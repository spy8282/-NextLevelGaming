namespace NextLevelGaming.Domain.Entities;

public sealed class OperatingHour
{
    public Guid Id { get; private set; } = Guid.NewGuid();
    public DayOfWeek DayOfWeek { get; private set; }
    public TimeOnly OpensAt { get; private set; }
    public TimeOnly ClosesAt { get; private set; }
    public bool IsClosed { get; private set; }

    private OperatingHour() { }

    public OperatingHour(DayOfWeek dayOfWeek, TimeOnly opensAt, TimeOnly closesAt)
    {
        DayOfWeek = dayOfWeek;
        OpensAt = opensAt;
        ClosesAt = closesAt;
    }

    public void Update(TimeOnly opensAt, TimeOnly closesAt, bool isClosed)
    {
        OpensAt = opensAt;
        ClosesAt = closesAt;
        IsClosed = isClosed;
    }
}
