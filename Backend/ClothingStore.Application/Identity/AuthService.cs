namespace ClothingStore.Application.Identity;

public sealed record AccessTokenResponse(string AccessToken, string TokenType, int ExpiresIn);
public sealed record CurrentCustomerResponse(Guid Id, string Email, string? Name, string Role);
// Внутренний результат. В JSON передаётся только Access, RawRefresh — только в cookie.
public sealed record AuthResult(AccessTokenResponse Access, string RawRefresh, DateTimeOffset ExpiresAt);
public sealed record SessionOwner(Guid CustomerId, DateTimeOffset ExpiresAt);
public sealed record SessionPolicy(TimeSpan Lifetime);

public interface IAccessTokenIssuer
{
    AccessTokenResponse Issue(Guid customerId, string role);
}

public interface IRefreshTokenCodec
{
    string Generate();
    string Hash(string raw);
}

public interface ISessionStore
{
    Task AddAsync(Guid customerId, string hash, DateTimeOffset now, DateTimeOffset expires, CancellationToken ct);
    Task<SessionOwner?> RotateAsync(string oldHash, string newHash, DateTimeOffset now, CancellationToken ct);
    Task RevokeAsync(string hash, DateTimeOffset now, CancellationToken ct);
}

public sealed class AuthService(CustomerService customers, ISessionStore sessions,
    IRefreshTokenCodec codec, IAccessTokenIssuer issuer, SessionPolicy policy, TimeProvider clock)
{
    public async Task<AuthResult> LoginAsync(LoginCustomerCommand command, CancellationToken ct)
    {
        var customer = await customers.LoginAsync(command, ct);
        var now = clock.GetUtcNow();
        var expires = now.Add(policy.Lifetime);
        var raw = codec.Generate();
        await sessions.AddAsync(customer.Id, codec.Hash(raw), now, expires, ct);
        return new(issuer.Issue(customer.Id, customer.Role), raw, expires);
    }

    public async Task<AuthResult> RefreshAsync(string? raw, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(raw) || raw.Length > 256)
            throw new UnauthorizedException("Сессия недействительна. Войдите снова.");
        var next = codec.Generate();
        var owner = await sessions.RotateAsync(codec.Hash(raw), codec.Hash(next), clock.GetUtcNow(), ct)
            ?? throw new UnauthorizedException("Сессия недействительна. Войдите снова.");
        var customer = await customers.GetAsync(owner.CustomerId, ct);
        return new(issuer.Issue(customer.Id, customer.Role), next, owner.ExpiresAt);
    }

    public async Task LogoutAsync(string? raw, CancellationToken ct)
    {
        if (!string.IsNullOrEmpty(raw) && raw.Length <= 256)
            await sessions.RevokeAsync(codec.Hash(raw), clock.GetUtcNow(), ct);
    }
}
