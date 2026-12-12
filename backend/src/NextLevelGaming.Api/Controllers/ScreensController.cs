using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using NextLevelGaming.Api.Services;
using NextLevelGaming.Domain.Entities;
using NextLevelGaming.Infrastructure.Persistence;

namespace NextLevelGaming.Api.Controllers;

[ApiController]
[Route("api/screens")]
[Authorize(Roles = "Customer,Admin")]
public sealed class ScreensController(NextLevelGamingDbContext db, ScreenAvailabilityService availability) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<ScreenAvailability>> Get(DateOnly? date, Guid? gameId) => availability.GetAsync(
        date ?? DateOnly.FromDateTime(ScreenAvailabilityService.VenueNow()), User.IsInRole(nameof(UserRole.Admin)), gameId);

    [HttpPost("{number:int}/maintenance")]
    [Authorize(Roles = nameof(UserRole.Admin))]
    public async Task<IActionResult> ScheduleMaintenance(int number, MaintenanceRequest request)
    {
        var start = request.StartsAt ?? ScreenAvailabilityService.VenueNow();
        if (start.Kind != DateTimeKind.Unspecified || request.EndsAt.Kind != DateTimeKind.Unspecified ||
            request.EndsAt <= start || request.EndsAt <= ScreenAvailabilityService.VenueNow())
            return BadRequest("Enter a valid maintenance window in venue local time.");

        await using var transaction = await db.Database.BeginTransactionAsync();
        await availability.LockScreenAsync(number);
        if (!await db.GamingScreens.AnyAsync(screen => screen.Number == number)) return NotFound();
        if (await availability.HasMaintenanceAsync(number, start, request.EndsAt)) return Conflict("Maintenance is already scheduled during that window.");

        var firstDay = DateOnly.FromDateTime(start);
        var lastDay = DateOnly.FromDateTime(request.EndsAt);
        var startTime = TimeOnly.FromDateTime(start);
        var endTime = TimeOnly.FromDateTime(request.EndsAt);
        if (await db.Bookings.AnyAsync(booking => booking.ScreenNumber == number && booking.Status == BookingStatus.Confirmed &&
                (booking.BookingDate > firstDay || (booking.BookingDate == firstDay && booking.EndTime > startTime)) &&
                (booking.BookingDate < lastDay || (booking.BookingDate == lastDay && booking.StartTime < endTime))))
            return Conflict("A booking already overlaps that maintenance window.");

        db.ScreenMaintenance.Add(new ScreenMaintenance(number, start, request.EndsAt));
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        return NoContent();
    }

    [HttpDelete("{number:int}/maintenance/{id:guid}")]
    [Authorize(Roles = nameof(UserRole.Admin))]
    public async Task<IActionResult> RemoveMaintenance(int number, Guid id)
    {
        await using var transaction = await db.Database.BeginTransactionAsync();
        await availability.LockScreenAsync(number);
        var window = await db.ScreenMaintenance.SingleOrDefaultAsync(window => window.ScreenNumber == number && window.Id == id);
        if (window is null) return NotFound();
        db.ScreenMaintenance.Remove(window);
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        return NoContent();
    }
}

public sealed record MaintenanceRequest(DateTime? StartsAt, DateTime EndsAt);
