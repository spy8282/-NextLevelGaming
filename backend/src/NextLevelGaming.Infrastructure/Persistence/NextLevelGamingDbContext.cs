using Microsoft.EntityFrameworkCore;
using NextLevelGaming.Domain.Entities;

namespace NextLevelGaming.Infrastructure.Persistence;

public sealed class NextLevelGamingDbContext(DbContextOptions<NextLevelGamingDbContext> options)
    : DbContext(options)
{
    public DbSet<GamingZone> GamingZones => Set<GamingZone>();
    public DbSet<UserAccount> UserAccounts => Set<UserAccount>();
    public DbSet<Booking> Bookings => Set<Booking>();
    public DbSet<PricingRule> PricingRules => Set<PricingRule>();
    public DbSet<OperatingHour> OperatingHours => Set<OperatingHour>();
    public DbSet<GamingScreen> GamingScreens => Set<GamingScreen>();
    public DbSet<ScreenMaintenance> ScreenMaintenance => Set<ScreenMaintenance>();
    public DbSet<LoyaltySettings> LoyaltySettings => Set<LoyaltySettings>();
    public DbSet<LoyaltyTransaction> LoyaltyTransactions => Set<LoyaltyTransaction>();
    public DbSet<LoyaltyCampaign> LoyaltyCampaigns => Set<LoyaltyCampaign>();
    public DbSet<Game> Games => Set<Game>();
    public DbSet<GameGenre> GameGenres => Set<GameGenre>();
    public DbSet<GamePlatform> GamePlatforms => Set<GamePlatform>();
    public DbSet<ScreenGame> ScreenGames => Set<ScreenGame>();
    public DbSet<FavoriteGame> FavoriteGames => Set<FavoriteGame>();
    public DbSet<GameCover> GameCovers => Set<GameCover>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<UserAccount>().HasIndex(user => user.Email).IsUnique();
        modelBuilder.Entity<Booking>().HasQueryFilter(booking => !booking.IsDeleted);
        modelBuilder.Entity<Booking>().Property(booking => booking.TotalAmount).HasPrecision(10, 2);
        modelBuilder.Entity<GamingScreen>().HasKey(screen => screen.Number);
        modelBuilder.Entity<GamingScreen>().Property(screen => screen.Number).ValueGeneratedNever();
        modelBuilder.Entity<GamingScreen>().HasData(Enumerable.Range(1, 4).Select(number => new { Number = number }));
        modelBuilder.Entity<Booking>().HasOne<GamingScreen>().WithMany()
            .HasForeignKey(booking => booking.ScreenNumber).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<Booking>().HasIndex(booking => new { booking.ScreenNumber, booking.BookingDate, booking.StartTime });
        modelBuilder.Entity<ScreenMaintenance>().HasOne<GamingScreen>().WithMany()
            .HasForeignKey(window => window.ScreenNumber).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<ScreenMaintenance>().HasIndex(window => new { window.ScreenNumber, window.StartsAt });
        modelBuilder.Entity<Booking>().Property(booking => booking.RewardDiscount).HasPrecision(10, 2);
        modelBuilder.Entity<Booking>().Property(booking => booking.PaidAmount).HasPrecision(10, 2);
        modelBuilder.Entity<Booking>().Property(booking => booking.RefundedAmount).HasPrecision(10, 2);
        modelBuilder.Entity<Booking>().Property(booking => booking.AwardSpendUnit).HasPrecision(10, 2);
        modelBuilder.Entity<LoyaltySettings>().Property(settings => settings.SpendUnit).HasPrecision(10, 2);
        modelBuilder.Entity<LoyaltySettings>().Property(settings => settings.RedemptionDiscount).HasPrecision(10, 2);
        modelBuilder.Entity<LoyaltySettings>().HasData(new LoyaltySettings());
        modelBuilder.Entity<LoyaltyCampaign>().Property(campaign => campaign.Name).HasMaxLength(120);
        modelBuilder.Entity<LoyaltyTransaction>().HasOne<UserAccount>().WithMany().HasForeignKey(entry => entry.UserAccountId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<LoyaltyTransaction>().HasOne<Booking>().WithMany().HasForeignKey(entry => entry.BookingId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<LoyaltyTransaction>().HasOne<LoyaltyCampaign>().WithMany().HasForeignKey(entry => entry.CampaignId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<LoyaltyTransaction>().HasIndex(entry => new { entry.UserAccountId, entry.CreatedUtc });
        modelBuilder.Entity<LoyaltyTransaction>().HasIndex(entry => new { entry.BookingId, entry.Type }).IsUnique()
            .HasFilter("[BookingId] IS NOT NULL AND [Type] <> 3");
        modelBuilder.Entity<LoyaltyTransaction>().HasIndex(entry => new { entry.UserAccountId, entry.CampaignId }).IsUnique()
            .HasFilter("[CampaignId] IS NOT NULL");
        modelBuilder.Entity<Game>().Property(game => game.Title).HasMaxLength(150);
        modelBuilder.Entity<Game>().Property(game => game.Description).HasMaxLength(4000);
        modelBuilder.Entity<Game>().HasOne(game => game.Genre).WithMany().OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<Game>().HasOne(game => game.Platform).WithMany().OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<GameGenre>().Property(genre => genre.Name).HasMaxLength(80);
        modelBuilder.Entity<GameGenre>().HasIndex(genre => genre.Name).IsUnique();
        modelBuilder.Entity<GamePlatform>().Property(platform => platform.Name).HasMaxLength(80);
        modelBuilder.Entity<GamePlatform>().HasIndex(platform => platform.Name).IsUnique();
        modelBuilder.Entity<ScreenGame>().HasKey(link => new { link.GameId, link.ScreenNumber });
        modelBuilder.Entity<Game>().HasMany(game => game.Screens).WithOne().HasForeignKey(link => link.GameId);
        modelBuilder.Entity<ScreenGame>().HasOne<GamingScreen>().WithMany().HasForeignKey(link => link.ScreenNumber);
        modelBuilder.Entity<FavoriteGame>().HasKey(favorite => new { favorite.UserAccountId, favorite.GameId });
        modelBuilder.Entity<FavoriteGame>().HasOne<Game>().WithMany().HasForeignKey(favorite => favorite.GameId);
        modelBuilder.Entity<FavoriteGame>().HasOne<UserAccount>().WithMany().HasForeignKey(favorite => favorite.UserAccountId);
        modelBuilder.Entity<GameCover>().HasKey(cover => cover.GameId);
        modelBuilder.Entity<GameCover>().Property(cover => cover.ContentType).HasMaxLength(20);
        modelBuilder.Entity<Game>().HasOne(game => game.Cover).WithOne().HasForeignKey<GameCover>(cover => cover.GameId);
        modelBuilder.Entity<Booking>().HasOne<Game>().WithMany().HasForeignKey(booking => booking.GameId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<PricingRule>().Property(rule => rule.OneControllerHourlyRate).HasPrecision(10, 2);
        modelBuilder.Entity<PricingRule>().Property(rule => rule.TwoControllerHourlyRate).HasPrecision(10, 2);
    }
}
