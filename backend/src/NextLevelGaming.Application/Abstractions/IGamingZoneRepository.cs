using NextLevelGaming.Domain.Entities;

namespace NextLevelGaming.Application.Abstractions;

public interface IGamingZoneRepository
{
    Task<IReadOnlyList<GamingZone>> GetAllAsync(CancellationToken cancellationToken = default);
}
