using ClothingStore.Application.Identity;
using ClothingStore.Domain.Common;
using ClothingStore.Domain.Identity;
using Microsoft.EntityFrameworkCore;

namespace ClothingStore.Infrastructure.Persistence;

public sealed class SessionStore(ApplicationDbContext db) : ISessionStore
{
    public async Task AddAsync(Guid customerId, string hash, DateTimeOffset now,
        DateTimeOffset expires, CancellationToken ct)
    {
        db.RefreshTokens.Add(RefreshToken.Create(CustomerId.From(customerId), hash, now, expires));
        await db.SaveChangesAsync(ct);
    }

    public async Task<SessionOwner?> RotateAsync(string oldHash, string newHash,
        DateTimeOffset now, CancellationToken ct)
    {
        var old = await db.RefreshTokens.AsNoTracking()
            .SingleOrDefaultAsync(x => x.TokenHash == oldHash, ct);
        if (old is null || !old.IsActive(now)) return null;

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var changed = await db.RefreshTokens
            .Where(x => x.Id == old.Id && x.RevokedAt == null && x.ExpiresAt > now)
            .ExecuteUpdateAsync(set => set.SetProperty(x => x.RevokedAt, (DateTimeOffset?)now), ct);
        if (changed != 1) return null;

        db.RefreshTokens.Add(RefreshToken.Create(old.CustomerId, newHash, now, old.ExpiresAt));
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return new(old.CustomerId.Value, old.ExpiresAt);
    }

    public async Task RevokeAsync(string hash, DateTimeOffset now, CancellationToken ct)
    {
        await db.RefreshTokens.Where(x => x.TokenHash == hash && x.RevokedAt == null)
            .ExecuteUpdateAsync(set => set.SetProperty(x => x.RevokedAt, (DateTimeOffset?)now), ct);
    }
}
