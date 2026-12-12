using Microsoft.EntityFrameworkCore;
using NextLevelGaming.Domain.Entities;
using NextLevelGaming.Infrastructure.Persistence;

namespace NextLevelGaming.Api.Services;

public sealed class LoyaltyService(NextLevelGamingDbContext db)
{
    public Task LockAsync(Guid userId) => ScreenAvailabilityService.LockAsync(db, $"NextLevelGaming:loyalty:{userId:D}");

    public Task<LoyaltySettings> SettingsAsync() => db.LoyaltySettings.SingleAsync();
    public Task<long> BalanceAsync(Guid userId) => db.LoyaltyTransactions.Where(entry => entry.UserAccountId == userId).SumAsync(entry => (long)entry.Points);

    public async Task<string?> RedeemAsync(Booking booking)
    {
        await LockAsync(booking.UserAccountId);
        var settings = await SettingsAsync();
        if (!settings.Enabled) return "The loyalty program is disabled.";
        if (settings.RedemptionDiscount > booking.TotalAmount) return "The booking price is below the reward discount.";
        if (await BalanceAsync(booking.UserAccountId) < settings.RedemptionPoints) return "You do not have enough points for this reward.";
        booking.ApplyReward(settings.RedemptionDiscount);
        Add(booking, LoyaltyTransactionType.Redeem, -settings.RedemptionPoints);
        return null;
    }

    public async Task ReconcileAsync(Booking booking)
    {
        if (booking.CompletedUtc is null || booking.PaidAmount is null) return;
        var entries = await db.LoyaltyTransactions.Where(entry => entry.BookingId == booking.Id &&
            (entry.Type == LoyaltyTransactionType.Earn || entry.Type == LoyaltyTransactionType.RefundAdjustment)).ToListAsync();
        if (booking.AwardSpendUnit is null)
        {
            var settings = await SettingsAsync();
            if (!settings.Enabled) return;
            booking.SnapshotEarningRule(settings);
        }
        var earned = booking.Status == BookingStatus.Cancelled ? 0 :
            decimal.Floor((booking.PaidAmount.Value - booking.RefundedAmount) / booking.AwardSpendUnit!.Value) * booking.AwardPointsPerUnit!.Value;
        var change = (int)(Math.Min(earned, int.MaxValue) - entries.Sum(entry => (long)entry.Points));
        if (change != 0) Add(booking, entries.Count == 0 ? LoyaltyTransactionType.Earn : LoyaltyTransactionType.RefundAdjustment, change);
    }

    public async Task RestoreAsync(Booking booking)
    {
        var points = -await db.LoyaltyTransactions.Where(entry => entry.BookingId == booking.Id &&
            (entry.Type == LoyaltyTransactionType.Redeem || entry.Type == LoyaltyTransactionType.RestoreRedemption)).SumAsync(entry => entry.Points);
        if (points > 0) Add(booking, LoyaltyTransactionType.RestoreRedemption, points);
    }

    private void Add(Booking booking, LoyaltyTransactionType type, int points) => db.LoyaltyTransactions.Add(new LoyaltyTransaction
    {
        BookingId = booking.Id, UserAccountId = booking.UserAccountId, Type = type, Points = points,
    });
}
