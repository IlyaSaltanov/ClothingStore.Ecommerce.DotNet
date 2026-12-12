using ClothingStore.Domain.Common;
using ClothingStore.Domain.ValueObjects;

namespace ClothingStore.Domain.Identity;

public sealed class Customer : AggregateRoot<CustomerId>
{
    public const int MinimumPasswordLength = 8;

    private Customer()
    {
        Name = "";
        Email = default;
        PasswordHash = "";
    }

    public string? Name { get; private set; }
    public EmailAddress Email { get; private set; }
    public string PasswordHash { get; private set; }
    public PostalAddress? Address { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }

    public static void EnsurePasswordIsAcceptable(string? password)
    {
        if (string.IsNullOrWhiteSpace(password) || password.Trim().Length < MinimumPasswordLength)
            throw new DomainException("Пароль должен быть не короче 8 символов.");
        if (password.Length > 128)
            throw new DomainException("Пароль должен быть не длиннее 128 символов.");
    }

    public static Customer Register(string? name, EmailAddress email, string passwordHash, PostalAddress? address)
    {
        if (string.IsNullOrWhiteSpace(passwordHash))
            throw new DomainException("Пароль не задан.");

        return new Customer
        {
            Id = CustomerId.New(),
            Name = string.IsNullOrWhiteSpace(name) ? null : TextRule.Required(name, "Укажите имя.", 200),
            Email = email,
            PasswordHash = passwordHash,
            Address = address,
            CreatedAt = DateTimeOffset.UtcNow
        };
    }

    public void ChangeAddress(PostalAddress address) => Address = address;
}
