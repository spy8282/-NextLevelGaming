namespace NextLevelGaming.Domain.Entities;

public sealed class Game
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public int GenreId { get; set; }
    public GameGenre Genre { get; set; } = null!;
    public int PlatformId { get; set; }
    public GamePlatform Platform { get; set; } = null!;
    public int MaxPlayers { get; set; }
    public bool IsAvailable { get; set; }
    public bool IsArchived { get; set; }
    public ICollection<ScreenGame> Screens { get; set; } = [];
    public GameCover? Cover { get; set; }
}

public sealed class GameGenre
{
    public int Id { get; init; }
    public string Name { get; set; } = string.Empty;
}

public sealed class GamePlatform
{
    public int Id { get; init; }
    public string Name { get; set; } = string.Empty;
}

public sealed class ScreenGame
{
    public Guid GameId { get; init; }
    public int ScreenNumber { get; init; }
}

public sealed class FavoriteGame
{
    public Guid UserAccountId { get; init; }
    public Guid GameId { get; init; }
}

public sealed class GameCover
{
    public Guid GameId { get; init; }
    public byte[] Image { get; set; } = [];
    public string ContentType { get; set; } = string.Empty;
}
