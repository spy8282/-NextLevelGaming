using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using NextLevelGaming.Api.Security;
using NextLevelGaming.Api.Services;
using NextLevelGaming.Domain.Entities;
using NextLevelGaming.Infrastructure.Persistence;

namespace NextLevelGaming.Api.Controllers;

[ApiController]
[Route("api/auth")]
public sealed class AuthController(NextLevelGamingDbContext db, JwtTokenService tokens, EmailNotificationService notifications) : ControllerBase
{
    [HttpPost("register")]
    public async Task<ActionResult<AuthResponse>> Register(RegisterRequest request)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(request.Name) || string.IsNullOrWhiteSpace(email) || request.Password.Length < 8)
            return BadRequest("A name, valid email, and password of at least 8 characters are required.");
        if (await db.UserAccounts.AnyAsync(user => user.Email == email))
            return Conflict("An account with this email already exists.");

        var user = new UserAccount(request.Name, email, PasswordService.Hash(request.Password), UserRole.Customer);
        db.UserAccounts.Add(user);
        await db.SaveChangesAsync();
        await notifications.SendWelcomeAsync(user);
        return Ok(new AuthResponse(tokens.Create(user), user.Name, user.Email, user.Role.ToString()));
    }

    [HttpPost("login")]
    public async Task<ActionResult<AuthResponse>> Login(LoginRequest request)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        var user = await db.UserAccounts.SingleOrDefaultAsync(candidate => candidate.Email == email && candidate.IsActive);
        if (user is null || !PasswordService.Verify(request.Password, user.PasswordHash))
            return Unauthorized("Invalid email or password.");
        return Ok(new AuthResponse(tokens.Create(user), user.Name, user.Email, user.Role.ToString()));
    }
}

public sealed record RegisterRequest(string Name, string Email, string Password);
public sealed record LoginRequest(string Email, string Password);
public sealed record AuthResponse(string Token, string Name, string Email, string Role);
