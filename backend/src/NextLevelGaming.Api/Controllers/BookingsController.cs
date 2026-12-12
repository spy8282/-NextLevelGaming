using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using NextLevelGaming.Domain.Entities;
using NextLevelGaming.Infrastructure.Persistence;
using NextLevelGaming.Api.Services;

namespace NextLevelGaming.Api.Controllers;

[ApiController]
[Route("api/bookings")]
[Authorize(Roles = nameof(UserRole.Customer))]
public sealed class BookingsController(NextLevelGamingDbContext db, EmailNotificationService notifications,
    ScreenAvailabilityService availability, LoyaltyService loyalty) : ControllerBase
{
    [HttpGet("availability")]
    public async Task<ActionResult<object>> Availability(DateOnly date)
    {
        var hours = await db.OperatingHours.SingleOrDefaultAsync(x => x.DayOfWeek == date.DayOfWeek);
        var rateType = date.DayOfWeek is DayOfWeek.Saturday or DayOfWeek.Sunday ? DayRateType.Weekend : DayRateType.Weekday;
        var pricing = await db.PricingRules.SingleOrDefaultAsync(x => x.RateType == rateType);
        if (hours is null || pricing is null) return NotFound("Availability is not configured.");
        return new { hours.IsClosed, hours.OpensAt, hours.ClosesAt, RateType = rateType.ToString(), pricing.OneControllerHourlyRate, pricing.TwoControllerHourlyRate };
    }

    [HttpGet("mine")]
    public async Task<IReadOnlyList<Booking>> Mine()
    {
        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue(ClaimTypes.Name) ?? Guid.Empty.ToString());
        return await db.Bookings.AsNoTracking().Where(booking => booking.UserAccountId == userId).OrderByDescending(booking => booking.BookingDate).ToListAsync();
    }

    [HttpPost]
    public async Task<ActionResult<Booking>> Create(CreateBookingRequest request)
    {
        if (request.ControllerCount is < 1 or > 2 || !await db.GamingScreens.AnyAsync(screen => screen.Number == request.ScreenNumber))
            return BadRequest("Choose a valid screen and one or two controllers.");
        if (string.IsNullOrWhiteSpace(request.PlayerOneName) || (request.ControllerCount == 2 && string.IsNullOrWhiteSpace(request.PlayerTwoName)))
            return BadRequest("Enter a name for each controller.");
        if (request.EndTime <= request.StartTime || request.EndTime != request.StartTime.AddHours(1))
            return BadRequest("Bookings are available in one-hour slots.");
        if (request.BookingDate.ToDateTime(request.StartTime) < ScreenAvailabilityService.VenueNow())
            return BadRequest("Bookings cannot be made in the past.");

        var operatingHours = await db.OperatingHours.SingleOrDefaultAsync(x => x.DayOfWeek == request.BookingDate.DayOfWeek);
        if (operatingHours is null || operatingHours.IsClosed || request.StartTime < operatingHours.OpensAt || request.EndTime > operatingHours.ClosesAt)
            return BadRequest("The gaming zone is closed or unavailable during the selected time.");

        await using var transaction = await db.Database.BeginTransactionAsync();
        await availability.LockScreenAsync(request.ScreenNumber);
        if (request.GameId is { } gameId)
        {
            await ScreenAvailabilityService.LockAsync(db, $"NextLevelGaming:game:{gameId:D}");
            if (!await db.Games.AnyAsync(game => game.Id == gameId && game.IsAvailable && !game.IsArchived &&
                    game.Screens.Any(link => link.ScreenNumber == request.ScreenNumber)))
                return Conflict("That game is unavailable on the selected screen.");
        }
        if (await availability.HasMaintenanceAsync(request.ScreenNumber, request.BookingDate.ToDateTime(request.StartTime),
                request.BookingDate.ToDateTime(request.EndTime)))
            return Conflict("That screen is under maintenance during the selected time.");

        var overlaps = await db.Bookings.AnyAsync(booking => booking.ScreenNumber == request.ScreenNumber &&
            booking.BookingDate == request.BookingDate && booking.Status == BookingStatus.Confirmed &&
            request.StartTime < booking.EndTime && request.EndTime > booking.StartTime);
        if (overlaps) return Conflict("That screen is already booked for the selected time.");

        var rateType = request.BookingDate.DayOfWeek is DayOfWeek.Saturday or DayOfWeek.Sunday ? DayRateType.Weekend : DayRateType.Weekday;
        var pricing = await db.PricingRules.SingleOrDefaultAsync(x => x.RateType == rateType);
        if (pricing is null) return Problem("Pricing is not configured.");
        var rate = request.ControllerCount == 1 ? pricing.OneControllerHourlyRate : pricing.TwoControllerHourlyRate;
        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier) ?? Guid.Empty.ToString());
        var booking = new Booking(userId, request.ScreenNumber, request.ControllerCount, request.BookingDate,
            request.StartTime, request.EndTime, rate * (request.EndTime - request.StartTime).Hours,
            request.PlayerOneName, request.ControllerCount == 2 ? request.PlayerTwoName : null);
        db.Bookings.Add(booking);
        if (request.GameId is { } selectedGame) booking.SelectGame(selectedGame);
        if (request.RedeemReward && await loyalty.RedeemAsync(booking) is { } redemptionError)
            return Conflict(redemptionError);
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        var customer = await db.UserAccounts.SingleOrDefaultAsync(user => user.Id == userId);
        if (customer is not null)
            await notifications.SendBookingConfirmationAsync(customer, booking);
        return CreatedAtAction(nameof(Mine), new { id = booking.Id }, booking);
    }

}

public sealed record CreateBookingRequest(int ScreenNumber, int ControllerCount, DateOnly BookingDate, TimeOnly StartTime, TimeOnly EndTime, string PlayerOneName, string? PlayerTwoName, bool RedeemReward = false, Guid? GameId = null);
