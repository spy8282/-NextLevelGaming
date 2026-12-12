using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using NextLevelGaming.Domain.Entities;
using NextLevelGaming.Infrastructure.Persistence;
using NextLevelGaming.Api.Services;

namespace NextLevelGaming.Api.Controllers;

[ApiController]
[Route("api/admin")]
[Authorize(Roles = nameof(UserRole.Admin))]
public sealed class AdminController(NextLevelGamingDbContext db, LoyaltyService loyalty) : ControllerBase
{
    [HttpGet("bookings")]
    public async Task<IReadOnlyList<AdminBookingResponse>> Bookings() => await db.Bookings.AsNoTracking()
        .OrderByDescending(x => x.BookingDate)
        .ThenBy(x => x.StartTime)
        .Select(booking => new AdminBookingResponse(
            booking.Id,
            booking.ScreenNumber,
            booking.ControllerCount,
            booking.BookingDate,
            booking.StartTime,
            booking.EndTime,
            booking.TotalAmount,
            booking.Status,
            db.UserAccounts.Where(user => user.Id == booking.UserAccountId).Select(user => user.Name != "" ? user.Name : user.Email).FirstOrDefault() ?? "Unknown customer",
            booking.PlayerOneName,
            booking.PlayerTwoName, booking.PaidAmount, booking.RefundedAmount, booking.CompletedUtc))
        .ToListAsync();

    [HttpGet("revenue")]
    public async Task<object> Revenue()
    {
        var today = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeBySystemTimeZoneId(DateTime.UtcNow, "India Standard Time"));
        // Archived bookings remain part of revenue when their booking status is confirmed.
        var bookings = await db.Bookings.IgnoreQueryFilters().AsNoTracking().Where(x => x.Status == BookingStatus.Confirmed).ToListAsync();
        return new
        {
            Day = bookings.Where(x => x.BookingDate == today).Sum(x => x.TotalAmount),
            Week = bookings.Where(x => x.BookingDate >= today.AddDays(-6)).Sum(x => x.TotalAmount),
            Month = bookings.Where(x => x.BookingDate.Year == today.Year && x.BookingDate.Month == today.Month).Sum(x => x.TotalAmount)
        };
    }

    [HttpPost("bookings/{id:guid}/cancel")]
    public async Task<IActionResult> CancelBooking(Guid id)
    {
        return await UpdateSession(id, async booking =>
        {
            if (booking.PaidAmount > booking.RefundedAmount) return "Record the full refund before cancelling this booking.";
            booking.Cancel();
            await loyalty.RestoreAsync(booking);
            return null;
        });
    }

    [HttpDelete("bookings/{id:guid}")]
    public async Task<IActionResult> DeleteBooking(Guid id)
    {
        return await UpdateSession(id, booking =>
        {
            if (booking.Status == BookingStatus.Confirmed && booking.CompletedUtc is null && (booking.RewardDiscount > 0 || booking.PaidAmount is not null))
                return Task.FromResult<string?>("Cancel and settle this booking before deleting it.");
            booking.SoftDelete();
            return Task.FromResult<string?>(null);
        });
    }

    [HttpPut("bookings/{id:guid}/settlement")]
    public Task<IActionResult> SettleBooking(Guid id, SettlementRequest request) => UpdateSession(id, async booking =>
    {
        if (booking.Status == BookingStatus.Cancelled) return "This booking was cancelled.";
        if (request.Completed && booking.BookingDate.ToDateTime(booking.EndTime) > ScreenAvailabilityService.VenueNow())
            return "The session has not ended yet.";
        if (request.Paid) booking.RecordPayment();
        if (request.Completed) booking.Complete();
        if (request.RefundedAmount is { } refund)
        {
            if (booking.PaidAmount is null || refund < booking.RefundedAmount || refund > booking.PaidAmount || decimal.Round(refund, 2) != refund)
                return "Enter a cumulative refund between the amount already refunded and the payment received.";
            booking.RecordRefund(refund);
            if (refund == booking.PaidAmount) await loyalty.RestoreAsync(booking);
        }
        return null;
    });

    private async Task<IActionResult> UpdateSession(Guid id, Func<Booking, Task<string?>> update)
    {
        await using var transaction = await db.Database.BeginTransactionAsync();
        var user = await db.Bookings.Where(booking => booking.Id == id).Select(booking => (Guid?)booking.UserAccountId).SingleOrDefaultAsync();
        if (user is null) return NotFound("Booking not found.");
        await loyalty.LockAsync(user.Value);
        var booking = await db.Bookings.SingleOrDefaultAsync(booking => booking.Id == id);
        if (booking is null) return NotFound("Booking not found.");
        if (await update(booking) is { } error) return Conflict(error);
        await loyalty.ReconcileAsync(booking);
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        return NoContent();
    }

    [HttpGet("settings")]
    public async Task<object> Settings() => new
    {
        Pricing = await db.PricingRules.AsNoTracking().OrderBy(x => x.RateType).ToListAsync(),
        Hours = await db.OperatingHours.AsNoTracking().OrderBy(x => x.DayOfWeek).ToListAsync()
    };

    [HttpPut("pricing/{rateType}")]
    public async Task<IActionResult> UpdatePricing(DayRateType rateType, UpdatePricingRequest request)
    {
        if (request.OneControllerHourlyRate <= 0 || request.TwoControllerHourlyRate <= 0 || request.TwoControllerHourlyRate < request.OneControllerHourlyRate)
            return BadRequest("Rates must be positive and the two-controller rate cannot be lower than the one-controller rate.");
        var rule = await db.PricingRules.SingleOrDefaultAsync(x => x.RateType == rateType);
        if (rule is null) return NotFound("Pricing rule not found.");
        rule.Update(request.OneControllerHourlyRate, request.TwoControllerHourlyRate);
        await db.SaveChangesAsync();
        return NoContent();
    }

    [HttpPut("hours/{dayOfWeek}")]
    public async Task<IActionResult> UpdateHours(DayOfWeek dayOfWeek, UpdateHoursRequest request)
    {
        if (!request.IsClosed && request.ClosesAt <= request.OpensAt) return BadRequest("Closing time must be after opening time.");
        var hours = await db.OperatingHours.SingleOrDefaultAsync(x => x.DayOfWeek == dayOfWeek);
        if (hours is null) return NotFound("Operating hours not found.");
        hours.Update(request.OpensAt, request.ClosesAt, request.IsClosed);
        await db.SaveChangesAsync();
        return NoContent();
    }
}

public sealed record UpdatePricingRequest(decimal OneControllerHourlyRate, decimal TwoControllerHourlyRate);
public sealed record UpdateHoursRequest(TimeOnly OpensAt, TimeOnly ClosesAt, bool IsClosed);
public sealed record AdminBookingResponse(Guid Id, int ScreenNumber, int ControllerCount, DateOnly BookingDate, TimeOnly StartTime, TimeOnly EndTime, decimal TotalAmount, BookingStatus Status, string BookedBy, string PlayerOneName, string? PlayerTwoName, decimal? PaidAmount, decimal RefundedAmount, DateTime? CompletedUtc);
public sealed record SettlementRequest(bool Paid, bool Completed, decimal? RefundedAmount);
