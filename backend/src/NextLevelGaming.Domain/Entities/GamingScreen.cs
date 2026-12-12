namespace NextLevelGaming.Domain.Entities;

public sealed class GamingScreen
{
    public int Number { get; private set; }
}

public sealed class ScreenMaintenance
{
    public Guid Id { get; private set; } = Guid.NewGuid();
    public int ScreenNumber { get; private set; }
    public DateTime StartsAt { get; private set; }
    public DateTime EndsAt { get; private set; }

    private ScreenMaintenance() { }

    public ScreenMaintenance(int screenNumber, DateTime startsAt, DateTime endsAt)
    {
        ScreenNumber = screenNumber;
        StartsAt = startsAt;
        EndsAt = endsAt;
    }
}
