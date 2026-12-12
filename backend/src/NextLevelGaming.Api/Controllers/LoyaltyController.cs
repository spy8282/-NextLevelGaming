using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using NextLevelGaming.Api.Services;
using NextLevelGaming.Domain.Entities;
using NextLevelGaming.Infrastructure.Persistence;

namespace NextLevelGaming.Api.Controllers;

[ApiController]
[Route("api/loyalty")]
[Authorize]
public sealed class LoyaltyController(NextLevelGamingDbContext db, LoyaltyService loyalty) : ControllerBase
{
    private Guid CustomerId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpGet("mine")]
    [Authorize(Roles = nameof(UserRole.Customer))]
    public async Task<object> Mine()
    {
        var settings = await loyalty.SettingsAsync();
        var balance = await loyalty.BalanceAsync(CustomerId);
        var now = DateTime.UtcNow;
        var campaigns = await db.LoyaltyCampaigns.AsNoTracking().Where(campaign => settings.Enabled && campaign.StartsUtc <= now && campaign.EndsUtc > now)
            .Select(campaign => new { campaign.Id, campaign.Name, campaign.BonusPoints, campaign.EndsUtc,
                Claimed = db.LoyaltyTransactions.Any(entry => entry.CampaignId == campaign.Id && entry.UserAccountId == CustomerId) }).ToListAsync();
        return new { Settings = settings, Balance = Math.Max(0, balance), PendingRecovery = Math.Max(0, -balance), Transactions = await History(CustomerId), Campaigns = campaigns };
    }

    [HttpPost("campaigns/{id:guid}/claim")]
    [Authorize(Roles = nameof(UserRole.Customer))]
    public async Task<IActionResult> Claim(Guid id)
    {
        var user = CustomerId;
        await using var transaction = await db.Database.BeginTransactionAsync();
        await loyalty.LockAsync(user);
        var now = DateTime.UtcNow;
        var campaign = await db.LoyaltyCampaigns.SingleOrDefaultAsync(item => item.Id == id && item.StartsUtc <= now && item.EndsUtc > now);
        if (campaign is null || !(await loyalty.SettingsAsync()).Enabled) return NotFound("This campaign is unavailable.");
        if (await db.LoyaltyTransactions.AnyAsync(entry => entry.CampaignId == id && entry.UserAccountId == user)) return NoContent();
        db.LoyaltyTransactions.Add(new LoyaltyTransaction { UserAccountId = user, CampaignId = id, Type = LoyaltyTransactionType.Campaign, Points = campaign.BonusPoints });
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        return NoContent();
    }

    [HttpGet("admin/settings")]
    [Authorize(Roles = nameof(UserRole.Admin))]
    public Task<LoyaltySettings> Settings() => loyalty.SettingsAsync();

    [HttpPut("admin/settings")]
    [Authorize(Roles = nameof(UserRole.Admin))]
    public async Task<IActionResult> UpdateSettings(LoyaltySettings request)
    {
        if (request.SpendUnit is < 1 or > 100000 || request.PointsPerUnit is < 1 or > 10000 ||
            request.RedemptionPoints is < 1 or > 100000 || request.RedemptionDiscount is < 0.01m or > 100000 ||
            decimal.Round(request.SpendUnit, 2) != request.SpendUnit || decimal.Round(request.RedemptionDiscount, 2) != request.RedemptionDiscount)
            return BadRequest("Enter valid positive loyalty rules and monetary amounts with at most two decimal places.");
        var settings = await loyalty.SettingsAsync();
        settings.Enabled = request.Enabled;
        settings.SpendUnit = request.SpendUnit;
        settings.PointsPerUnit = request.PointsPerUnit;
        settings.RedemptionPoints = request.RedemptionPoints;
        settings.RedemptionDiscount = request.RedemptionDiscount;
        await db.SaveChangesAsync();
        return NoContent();
    }

    [HttpGet("admin/customers")]
    [Authorize(Roles = nameof(UserRole.Admin))]
    public async Task<object> Customers() => await db.UserAccounts.AsNoTracking().Where(user => user.Role == UserRole.Customer)
        .OrderBy(user => user.Name).Select(user => new { user.Id, user.Name, user.Email,
            Balance = db.LoyaltyTransactions.Where(entry => entry.UserAccountId == user.Id).Sum(entry => (long)entry.Points) }).ToListAsync();

    [HttpGet("admin/customers/{id:guid}")]
    [Authorize(Roles = nameof(UserRole.Admin))]
    public Task<List<LoyaltyTransaction>> CustomerHistory(Guid id) => History(id);

    [HttpGet("admin/campaigns")]
    [Authorize(Roles = nameof(UserRole.Admin))]
    public Task<List<LoyaltyCampaign>> Campaigns() => db.LoyaltyCampaigns.AsNoTracking().OrderByDescending(campaign => campaign.StartsUtc).ToListAsync();

    [HttpPost("admin/campaigns")]
    [Authorize(Roles = nameof(UserRole.Admin))]
    public async Task<IActionResult> AddCampaign(CampaignRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Name) || request.Name.Trim().Length > 120 || request.BonusPoints is < 1 or > 100000 ||
            request.EndsAt <= request.StartsAt || request.EndsAt <= DateTimeOffset.UtcNow)
            return BadRequest("Enter a campaign name, positive bonus, and valid campaign dates.");
        var campaign = new LoyaltyCampaign { Name = request.Name.Trim(), BonusPoints = request.BonusPoints, StartsUtc = request.StartsAt.UtcDateTime, EndsUtc = request.EndsAt.UtcDateTime };
        db.LoyaltyCampaigns.Add(campaign);
        await db.SaveChangesAsync();
        return Ok(campaign);
    }

    private Task<List<LoyaltyTransaction>> History(Guid user) => db.LoyaltyTransactions.AsNoTracking()
        .Where(entry => entry.UserAccountId == user).OrderByDescending(entry => entry.CreatedUtc).ToListAsync();
}

public sealed record CampaignRequest(string Name, int BonusPoints, DateTimeOffset StartsAt, DateTimeOffset EndsAt);
