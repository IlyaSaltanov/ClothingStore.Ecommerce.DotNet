using ClothingStore.Domain.Common;

namespace ClothingStore.Domain.Identity;

public sealed class RefreshToken
{
    private RefreshToken() { }
    public Guid Id { get; private set; }
    public CustomerId CustomerId { get; private set; }
    public string TokenHash { get; private set; } = "";
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset ExpiresAt { get; private set; }
    public DateTimeOffset? RevokedAt { get; private set; }

    public bool IsActive(DateTimeOffset now) => RevokedAt is null && ExpiresAt > now;

    public static RefreshToken Create(CustomerId customerId, string hash,
        DateTimeOffset now, DateTimeOffset expires)
    {
        if (customerId.Value == Guid.Empty) throw new DomainException("Покупатель не задан.");
        if (hash.Length != 64 || hash.Any(c => !char.IsAsciiHexDigitUpper(c)))
            throw new DomainException("Некорректный хеш refresh token.");
        if (expires <= now) throw new DomainException("Срок сессии должен быть в будущем.");
        return new RefreshToken { Id = Guid.NewGuid(), CustomerId = customerId,
            TokenHash = hash, CreatedAt = now, ExpiresAt = expires };
    }

    public void Revoke(DateTimeOffset now)
    {
        if (now < CreatedAt) throw new DomainException("Отзыв раньше создания сессии невозможен.");
        RevokedAt ??= now;
    }
}
