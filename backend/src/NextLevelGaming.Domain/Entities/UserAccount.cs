namespace NextLevelGaming.Domain.Entities;

public enum UserRole
{
    Customer,
    Admin
}

public sealed class UserAccount
{
    public Guid Id { get; private set; } = Guid.NewGuid();
    public string Name { get; private set; } = string.Empty;
    public string Email { get; private set; } = string.Empty;
    public string PasswordHash { get; private set; } = string.Empty;
    public UserRole Role { get; private set; } = UserRole.Customer;
    public DateTime CreatedUtc { get; private set; } = DateTime.UtcNow;
    public bool IsActive { get; private set; } = true;

    private UserAccount() { }

    public UserAccount(string name, string email, string passwordHash, UserRole role)
    {
        Name = name.Trim();
        Email = email.Trim().ToLowerInvariant();
        PasswordHash = passwordHash;
        Role = role;
    }
}
