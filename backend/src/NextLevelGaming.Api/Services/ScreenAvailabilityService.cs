using Microsoft.EntityFrameworkCore;
using NextLevelGaming.Domain.Entities;
using NextLevelGaming.Infrastructure.Persistence;

namespace NextLevelGaming.Api.Services;

public sealed class ScreenAvailabilityService(NextLevelGamingDbContext db)
{
    public static DateTime VenueNow() => TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow,
        TimeZoneInfo.FindSystemTimeZoneById("India Standard Time"));

    public Task LockScreenAsync(int screenNumber) => LockAsync(db, "NextLevelGaming:screen:" + screenNumber);

    internal static Task LockAsync(NextLevelGamingDbContext db, string resource) => db.Database.ExecuteSqlInterpolatedAsync($"""
        DECLARE @result int;
        EXEC @result = sp_getapplock @Resource = {resource},
            @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 10000;
        IF @result < 0 THROW 51000, 'Unable to acquire the booking operation lock.', 1;
        """);

    public Task<bool> HasMaintenanceAsync(int screenNumber, DateTime start, DateTime end) =>
        db.ScreenMaintenance.AnyAsync(window => window.ScreenNumber == screenNumber &&
            window.StartsAt < end && window.EndsAt > start);

    public async Task<IReadOnlyList<ScreenAvailability>> GetAsync(DateOnly date, bool includeMaintenance, Guid? gameId = null)
    {
        var now = VenueNow();
        var today = DateOnly.FromDateTime(now);
        var searchStart = date < today ? today : date;
        var searchEnd = searchStart.AddDays(Math.Min(13, DateOnly.MaxValue.DayNumber - searchStart.DayNumber));
        var start = today.ToDateTime(TimeOnly.MinValue);
        var end = searchEnd.ToDateTime(TimeOnly.MaxValue);
        var screens = await db.GamingScreens.Where(screen => gameId == null || db.ScreenGames.Any(link => link.ScreenNumber == screen.Number &&
            link.GameId == gameId && db.Games.Any(game => game.Id == gameId && game.IsAvailable && !game.IsArchived)))
            .OrderBy(screen => screen.Number).Select(screen => screen.Number).ToListAsync();
        var hours = await db.OperatingHours.AsNoTracking().ToDictionaryAsync(hour => hour.DayOfWeek);
        var bookings = await db.Bookings.AsNoTracking().Where(booking => booking.Status == BookingStatus.Confirmed &&
            (booking.BookingDate == today || (booking.BookingDate >= searchStart && booking.BookingDate <= searchEnd))).ToListAsync();
        var maintenance = await db.ScreenMaintenance.AsNoTracking().Where(window => includeMaintenance
                ? window.EndsAt > now
                : window.StartsAt < end && window.EndsAt > start)
            .OrderBy(window => window.StartsAt).ToListAsync();

        return screens.Select(number =>
        {
            var screenBookings = bookings.Where(booking => booking.ScreenNumber == number).ToLookup(booking => booking.BookingDate);
            var windows = maintenance.Where(window => window.ScreenNumber == number).ToArray();
            var currentTime = TimeOnly.FromDateTime(now);
            var active = screenBookings[today].FirstOrDefault(booking => booking.StartTime <= currentTime && booking.EndTime > currentTime);
            var reserved = screenBookings[today].Any(booking => booking.StartTime > currentTime);
            var underMaintenance = windows.Any(window => window.StartsAt <= now && window.EndsAt > now);
            var status = active is not null ? "Occupied" : underMaintenance ? "Maintenance" : reserved ? "Reserved" : "Available";
            var selectedSlots = date < today ? [] : Slots(date).ToArray();
            DateTime? next = null;
            for (var dayNumber = searchStart.DayNumber; dayNumber <= searchEnd.DayNumber && next is null; dayNumber++)
            {
                var day = DateOnly.FromDayNumber(dayNumber);
                foreach (var slot in Slots(day).Take(1)) next = day.ToDateTime(slot);
            }

            return new ScreenAvailability(number, status, next, active is null ? null : today.ToDateTime(active.EndTime),
                selectedSlots, includeMaintenance ? windows : []);

            IEnumerable<TimeOnly> Slots(DateOnly day)
            {
                if (!hours.TryGetValue(day.DayOfWeek, out var operating) || operating.IsClosed) yield break;
                var close = day.ToDateTime(operating.ClosesAt);
                for (var slot = day.ToDateTime(operating.OpensAt); close - slot >= TimeSpan.FromHours(1); slot = slot.AddHours(1))
                {
                    var slotEnd = slot.AddHours(1);
                    var slotTime = TimeOnly.FromDateTime(slot);
                    var endTime = TimeOnly.FromDateTime(slotEnd);
                    if (slot >= now && !screenBookings[day].Any(booking => booking.StartTime < endTime && booking.EndTime > slotTime) &&
                        !windows.Any(window => window.StartsAt < slotEnd && window.EndsAt > slot)) yield return slotTime;
                }
            }
        }).ToArray();
    }
}

public sealed record ScreenAvailability(int ScreenNumber, string Status, DateTime? NextAvailableAt,
    DateTime? ActiveSessionEndsAt, IReadOnlyList<TimeOnly> Slots, IReadOnlyList<ScreenMaintenance> Maintenance);
