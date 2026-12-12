namespace NextLevelGaming.Domain.Entities;

public enum BookingStatus
{
    Confirmed,
    Cancelled
}

public sealed class Booking
{
    public Guid Id { get; private set; } = Guid.NewGuid();
    public Guid UserAccountId { get; private set; }
    public int ScreenNumber { get; private set; }
    public int ControllerCount { get; private set; }
    public DateOnly BookingDate { get; private set; }
    public TimeOnly StartTime { get; private set; }
    public TimeOnly EndTime { get; private set; }
    public string PlayerOneName { get; private set; } = string.Empty;
    public string? PlayerTwoName { get; private set; }
    public decimal TotalAmount { get; private set; }
    public Guid? GameId { get; private set; }
    public decimal RewardDiscount { get; private set; }
    public decimal? PaidAmount { get; private set; }
    public decimal RefundedAmount { get; private set; }
    public DateTime? CompletedUtc { get; private set; }
    public int? AwardPointsPerUnit { get; private set; }
    public decimal? AwardSpendUnit { get; private set; }
    public BookingStatus Status { get; private set; } = BookingStatus.Confirmed;
    public bool IsDeleted { get; private set; }
    public DateTime CreatedUtc { get; private set; } = DateTime.UtcNow;

    private Booking() { }

    public Booking(Guid userAccountId, int screenNumber, int controllerCount, DateOnly date,
        TimeOnly startTime, TimeOnly endTime, decimal totalAmount, string playerOneName, string? playerTwoName)
    {
        UserAccountId = userAccountId;
        ScreenNumber = screenNumber;
        ControllerCount = controllerCount;
        BookingDate = date;
        StartTime = startTime;
        EndTime = endTime;
        TotalAmount = totalAmount;
        PlayerOneName = playerOneName.Trim();
        PlayerTwoName = string.IsNullOrWhiteSpace(playerTwoName) ? null : playerTwoName.Trim();
    }

    public void SoftDelete() => IsDeleted = true;
    public void Cancel() => Status = BookingStatus.Cancelled;
    public void SelectGame(Guid gameId) => GameId = gameId;
    public void ApplyReward(decimal discount) { RewardDiscount = discount; TotalAmount -= discount; }
    public void RecordPayment() => PaidAmount ??= TotalAmount;
    public void Complete() => CompletedUtc ??= DateTime.UtcNow;
    public void RecordRefund(decimal cumulativeAmount) => RefundedAmount = cumulativeAmount;

    public void SnapshotEarningRule(LoyaltySettings settings)
    {
        AwardPointsPerUnit = settings.PointsPerUnit;
        AwardSpendUnit = settings.SpendUnit;
    }
}
