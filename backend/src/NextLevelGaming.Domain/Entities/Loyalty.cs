namespace NextLevelGaming.Domain.Entities;

public sealed class LoyaltySettings
{
    public int Id { get; set; } = 1;
    public bool Enabled { get; set; }
    public decimal SpendUnit { get; set; } = 100m;
    public int PointsPerUnit { get; set; } = 10;
    public int RedemptionPoints { get; set; } = 100;
    public decimal RedemptionDiscount { get; set; } = 25m;
}

public enum LoyaltyTransactionType { Earn, Redeem, RestoreRedemption, RefundAdjustment, Campaign }

public sealed class LoyaltyTransaction
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid UserAccountId { get; init; }
    public Guid? BookingId { get; init; }
    public Guid? CampaignId { get; init; }
    public LoyaltyTransactionType Type { get; init; }
    public int Points { get; init; }
    public DateTime CreatedUtc { get; init; } = DateTime.UtcNow;
}

public sealed class LoyaltyCampaign
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public string Name { get; init; } = string.Empty;
    public int BonusPoints { get; init; }
    public DateTime StartsUtc { get; init; }
    public DateTime EndsUtc { get; init; }
}
