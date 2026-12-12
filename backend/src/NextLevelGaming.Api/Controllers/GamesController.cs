using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using NextLevelGaming.Api.Services;
using NextLevelGaming.Domain.Entities;
using NextLevelGaming.Infrastructure.Persistence;

namespace NextLevelGaming.Api.Controllers;

[ApiController]
[Route("api/games")]
[Authorize(Roles = "Customer,Admin")]
public sealed class GamesController(NextLevelGamingDbContext db) : ControllerBase
{
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpGet]
    public Task<List<GameResponse>> List(string? search, int? genreId, int? platformId, int? players, bool favorites = false)
    {
        var games = db.Games.AsNoTracking().Where(game => !game.IsArchived);
        if (!string.IsNullOrWhiteSpace(search)) games = games.Where(game => game.Title.Contains(search.Trim()));
        if (genreId is not null) games = games.Where(game => game.GenreId == genreId);
        if (platformId is not null) games = games.Where(game => game.PlatformId == platformId);
        if (players is not null) games = games.Where(game => game.MaxPlayers >= players);
        var user = UserId;
        if (favorites) games = games.Where(game => db.FavoriteGames.Any(favorite => favorite.GameId == game.Id && favorite.UserAccountId == user));
        return Project(games.OrderBy(game => game.Title)).ToListAsync();
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<GameResponse>> Detail(Guid id)
    {
        var game = await Project(db.Games.AsNoTracking().Where(game => game.Id == id && !game.IsArchived)).SingleOrDefaultAsync();
        return game is null ? NotFound() : game;
    }

    [HttpGet("filters")]
    public async Task<object> Filters() => new
    {
        Genres = await db.GameGenres.AsNoTracking().OrderBy(item => item.Name).ToListAsync(),
        Platforms = await db.GamePlatforms.AsNoTracking().OrderBy(item => item.Name).ToListAsync(),
    };

    [HttpPost]
    [Authorize(Roles = nameof(UserRole.Admin))]
    public Task<IActionResult> Add(GameRequest request) => Save(null, request);

    [HttpPut("{id:guid}")]
    [Authorize(Roles = nameof(UserRole.Admin))]
    public Task<IActionResult> Update(Guid id, GameRequest request) => Save(id, request);

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = nameof(UserRole.Admin))]
    public async Task<IActionResult> Archive(Guid id)
    {
        await using var transaction = await db.Database.BeginTransactionAsync();
        await LockGame(id);
        var game = await db.Games.SingleOrDefaultAsync(game => game.Id == id && !game.IsArchived);
        if (game is null) return NotFound();
        game.IsArchived = true;
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        return NoContent();
    }

    [HttpPut("{id:guid}/favorite")]
    [Authorize(Roles = nameof(UserRole.Customer))]
    public Task<IActionResult> Favorite(Guid id) => SetFavorite(id, true);

    [HttpDelete("{id:guid}/favorite")]
    [Authorize(Roles = nameof(UserRole.Customer))]
    public Task<IActionResult> Unfavorite(Guid id) => SetFavorite(id, false);

    [HttpGet("{id:guid}/cover")]
    [AllowAnonymous]
    public async Task<IActionResult> Cover(Guid id)
    {
        var cover = await db.GameCovers.AsNoTracking().SingleOrDefaultAsync(cover => cover.GameId == id && db.Games.Any(game => game.Id == id && !game.IsArchived));
        if (cover is null) return NotFound();
        Response.Headers.XContentTypeOptions = "nosniff";
        return File(cover.Image, cover.ContentType);
    }

    [HttpPut("{id:guid}/cover")]
    [Authorize(Roles = nameof(UserRole.Admin))]
    [RequestSizeLimit(2_110_000)]
    [RequestFormLimits(MultipartBodyLengthLimit = 2_097_152)]
    public async Task<IActionResult> UploadCover(Guid id, IFormFile file, CancellationToken cancellationToken)
    {
        if (file.Length is < 12 or > 2_097_152) return BadRequest("Upload an image up to 2 MB.");
        using var buffer = new MemoryStream((int)file.Length);
        await file.CopyToAsync(buffer, cancellationToken);
        var image = buffer.ToArray();
        var contentType = CoverImageFormat.Detect(image);
        if (contentType is null || !string.Equals(file.ContentType, contentType, StringComparison.OrdinalIgnoreCase))
            return BadRequest("The cover must be a valid PNG, JPEG, or WebP image.");

        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await LockGame(id);
        if (!await db.Games.AnyAsync(game => game.Id == id && !game.IsArchived, cancellationToken)) return NotFound();
        var cover = await db.GameCovers.FindAsync([id], cancellationToken);
        if (cover is null)
        {
            cover = new GameCover { GameId = id };
            db.GameCovers.Add(cover);
        }
        cover.Image = image;
        cover.ContentType = contentType;
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return NoContent();
    }

    private async Task<IActionResult> Save(Guid? id, GameRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Title) || request.Title.Trim().Length > 150 || request.Description?.Length > 4000 ||
            request.MaxPlayers is < 1 or > 64 || request.ScreenNumbers is null || request.ScreenNumbers.Length > 100)
            return BadRequest("Enter a title, description up to 4,000 characters, and a player limit between 1 and 64.");
        await using var transaction = await db.Database.BeginTransactionAsync();
        await ScreenAvailabilityService.LockAsync(db, "NextLevelGaming:catalog-filters");
        if (!await db.GameGenres.AnyAsync(genre => genre.Id == request.GenreId) || !await db.GamePlatforms.AnyAsync(platform => platform.Id == request.PlatformId))
            return BadRequest("Choose a genre and platform.");
        var screenNumbers = request.ScreenNumbers.Distinct().ToArray();
        if (await db.GamingScreens.CountAsync(screen => screenNumbers.Contains(screen.Number)) != screenNumbers.Length)
            return BadRequest("Choose configured screens only.");

        Game game;
        if (id is { } existing)
        {
            await LockGame(existing);
            var found = await db.Games.Include(game => game.Screens).SingleOrDefaultAsync(game => game.Id == existing && !game.IsArchived);
            if (found is null) return NotFound();
            game = found;
        }
        else
        {
            game = new Game();
            db.Games.Add(game);
        }
        game.Title = request.Title.Trim();
        game.Description = request.Description?.Trim() ?? string.Empty;
        game.GenreId = request.GenreId;
        game.PlatformId = request.PlatformId;
        game.MaxPlayers = request.MaxPlayers;
        game.IsAvailable = request.IsAvailable;
        foreach (var link in game.Screens.Where(link => !screenNumbers.Contains(link.ScreenNumber)).ToArray()) game.Screens.Remove(link);
        foreach (var number in screenNumbers.Except(game.Screens.Select(link => link.ScreenNumber))) game.Screens.Add(new ScreenGame { GameId = game.Id, ScreenNumber = number });
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        return Ok(await Project(db.Games.AsNoTracking().Where(item => item.Id == game.Id)).SingleAsync());
    }

    private async Task<IActionResult> SetFavorite(Guid id, bool favorite)
    {
        var user = UserId;
        await using var transaction = await db.Database.BeginTransactionAsync();
        await LockGame(id);
        if (!await db.Games.AnyAsync(game => game.Id == id && !game.IsArchived)) return NotFound();
        var existing = await db.FavoriteGames.FindAsync(user, id);
        if (favorite && existing is null) db.FavoriteGames.Add(new FavoriteGame { GameId = id, UserAccountId = user });
        if (!favorite && existing is not null) db.FavoriteGames.Remove(existing);
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        return NoContent();
    }

    private Task LockGame(Guid id) => ScreenAvailabilityService.LockAsync(db, $"NextLevelGaming:game:{id:D}");

    private IQueryable<GameResponse> Project(IQueryable<Game> games)
    {
        var user = UserId;
        return games.Select(game => new GameResponse(game.Id, game.Title, game.Description, game.GenreId, game.Genre.Name, game.PlatformId,
            game.Platform.Name, game.MaxPlayers, game.IsAvailable, game.Cover != null,
            game.Screens.OrderBy(link => link.ScreenNumber).Select(link => link.ScreenNumber).ToArray(),
            db.FavoriteGames.Any(favorite => favorite.GameId == game.Id && favorite.UserAccountId == user)));
    }
}

public sealed record GameRequest(string Title, string? Description, int GenreId, int PlatformId, int MaxPlayers, bool IsAvailable, int[] ScreenNumbers);
public sealed record GameResponse(Guid Id, string Title, string Description, int GenreId, string Genre, int PlatformId, string Platform,
    int MaxPlayers, bool IsAvailable, bool HasCover, int[] ScreenNumbers, bool IsFavorite);
