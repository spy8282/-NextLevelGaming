namespace NextLevelGaming.Domain.Entities;

public enum DayRateType
{
    Weekday,
    Weekend
}

public sealed class PricingRule
{
    public Guid Id { get; private set; } = Guid.NewGuid();
    public DayRateType RateType { get; private set; }
    public decimal OneControllerHourlyRate { get; private set; }
    public decimal TwoControllerHourlyRate { get; private set; }
    public bool IsActive { get; private set; } = true;

    private PricingRule() { }

    public PricingRule(DayRateType rateType, decimal oneControllerHourlyRate, decimal twoControllerHourlyRate)
    {
        RateType = rateType;
        OneControllerHourlyRate = oneControllerHourlyRate;
        TwoControllerHourlyRate = twoControllerHourlyRate;
    }

    public void Update(decimal oneControllerHourlyRate, decimal twoControllerHourlyRate)
    {
        OneControllerHourlyRate = oneControllerHourlyRate;
        TwoControllerHourlyRate = twoControllerHourlyRate;
    }
}
