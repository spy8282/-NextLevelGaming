using Microsoft.EntityFrameworkCore;
using NextLevelGaming.Domain.Entities;
using NextLevelGaming.Infrastructure.Persistence;

namespace NextLevelGaming.Api.Security;

public static class AdminSeeder
{
    public static async Task SeedAsync(IServiceProvider services, IConfiguration configuration)
    {
        var db = services.GetRequiredService<NextLevelGamingDbContext>();
        if (!await db.PricingRules.AnyAsync())
        {
            db.PricingRules.AddRange(new PricingRule(DayRateType.Weekday, 250m, 400m), new PricingRule(DayRateType.Weekend, 250m, 400m));
        }
        if (!await db.OperatingHours.AnyAsync())
        {
            db.OperatingHours.AddRange(Enum.GetValues<DayOfWeek>().Select(day => new OperatingHour(day, new TimeOnly(11, 0), new TimeOnly(23, 0))));
        }
        var email = configuration["Admin:Email"]?.Trim().ToLowerInvariant();
        var password = configuration["Admin:Password"];
        if (!string.IsNullOrWhiteSpace(email) && !string.IsNullOrWhiteSpace(password) && !await db.UserAccounts.AnyAsync(user => user.Email == email))
            db.UserAccounts.Add(new UserAccount("Administrator", email, PasswordService.Hash(password), UserRole.Admin));
        await db.SaveChangesAsync();
    }
}
