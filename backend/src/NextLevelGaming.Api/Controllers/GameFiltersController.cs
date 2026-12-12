using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using NextLevelGaming.Api.Services;
using NextLevelGaming.Domain.Entities;
using NextLevelGaming.Infrastructure.Persistence;

namespace NextLevelGaming.Api.Controllers;

[ApiController]
[Authorize(Roles = nameof(UserRole.Admin))]
[Route("api/games/filters/{kind}")]
public sealed class GameFiltersController(NextLevelGamingDbContext db) : ControllerBase
{
    [HttpPost]
    public Task<IActionResult> Add(string kind, GameFilterRequest request) => Save(kind, null, request.Name);

    [HttpPut("{id:int}")]
    public Task<IActionResult> Update(string kind, int id, GameFilterRequest request) => Save(kind, id, request.Name);

    [HttpDelete("{id:int}")]
    public Task<IActionResult> Remove(string kind, int id) => Save(kind, id, null);

    private async Task<IActionResult> Save(string kind, int? id, string? name)
    {
        if (kind is not ("genres" or "platforms")) return NotFound();
        var deleting = HttpMethods.IsDelete(Request.Method);
        var label = name?.Trim();
        if (!deleting && (string.IsNullOrWhiteSpace(label) || label.Length > 80)) return BadRequest("Enter a name up to 80 characters.");
        await using var transaction = await db.Database.BeginTransactionAsync();
        await ScreenAvailabilityService.LockAsync(db, "NextLevelGaming:catalog-filters");
        var genre = kind == "genres";
        if (deleting && await db.Games.AnyAsync(game => genre ? game.GenreId == id : game.PlatformId == id))
            return Conflict("This value is used by an existing game.");
        if (!deleting && (genre
            ? await db.GameGenres.AnyAsync(item => item.Name == label && item.Id != id)
            : await db.GamePlatforms.AnyAsync(item => item.Name == label && item.Id != id))) return Conflict("This name already exists.");

        if (genre)
        {
            var item = id is null ? new GameGenre() : await db.GameGenres.FindAsync(id.Value);
            if (item is null) return NotFound();
            if (deleting) db.GameGenres.Remove(item);
            else item.Name = label!;
            if (id is null) db.GameGenres.Add(item);
        }
        else
        {
            var item = id is null ? new GamePlatform() : await db.GamePlatforms.FindAsync(id.Value);
            if (item is null) return NotFound();
            if (deleting) db.GamePlatforms.Remove(item);
            else item.Name = label!;
            if (id is null) db.GamePlatforms.Add(item);
        }
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        return NoContent();
    }
}

public sealed record GameFilterRequest(string Name);
