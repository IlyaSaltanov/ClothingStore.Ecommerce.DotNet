using ClothingStore.Application;
using ClothingStore.Application.Identity;
using ClothingStore.Domain;
using ClothingStore.Domain.Common;
using ClothingStore.Domain.Identity;
using ClothingStore.Domain.ValueObjects;
using ClothingStore.Infrastructure;
using ClothingStore.Infrastructure.Persistence;

namespace ClothingStore.Auth.Tests;

public sealed class AuthServiceTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 12, 0, 0, 0, TimeSpan.Zero);
    private sealed class Clock : TimeProvider { public override DateTimeOffset GetUtcNow() => Now; }
    private sealed class Customers : ICustomerRepository, IUnitOfWork
    {
        public readonly List<Customer> Rows = [];
        public Task<Customer?> FindAsync(CustomerId id, CancellationToken ct) => Task.FromResult(Rows.SingleOrDefault(x => x.Id == id));
        public Task<Customer?> FindByEmailAsync(EmailAddress email, CancellationToken ct) => Task.FromResult(Rows.SingleOrDefault(x => x.Email == email));
        public Task AddAsync(Customer customer, CancellationToken ct) { Rows.Add(customer); return Task.CompletedTask; }
        public Task SaveChangesAsync(CancellationToken ct) => Task.CompletedTask;
    }
    // Проверяет контракт application. Конкурентность PostgreSQL этим fake не проверяется.
    private sealed class Sessions : ISessionStore
    {
        public readonly List<RefreshToken> Rows = [];
        public Task AddAsync(Guid id, string hash, DateTimeOffset now, DateTimeOffset expires, CancellationToken ct)
        { Rows.Add(RefreshToken.Create(CustomerId.From(id), hash, now, expires)); return Task.CompletedTask; }
        public Task<SessionOwner?> RotateAsync(string oldHash, string newHash, DateTimeOffset now, CancellationToken ct)
        {
            var old = Rows.SingleOrDefault(x => x.TokenHash == oldHash);
            if (old is null || !old.IsActive(now)) return Task.FromResult<SessionOwner?>(null);
            old.Revoke(now);
            Rows.Add(RefreshToken.Create(old.CustomerId, newHash, now, old.ExpiresAt));
            return Task.FromResult<SessionOwner?>(new(old.CustomerId.Value, old.ExpiresAt));
        }
        public Task RevokeAsync(string hash, DateTimeOffset now, CancellationToken ct)
        { Rows.SingleOrDefault(x => x.TokenHash == hash)?.Revoke(now); return Task.CompletedTask; }
    }
    private sealed class Issuer : IAccessTokenIssuer
    {
        public AccessTokenResponse Issue(Guid id, string role) => new("test-access-for-" + id + "-" + role, "Bearer", 900);
    }
    private sealed class Setup
    {
        public readonly Customers Repository = new();
        public readonly Sessions Store = new();
        public readonly RefreshTokenCodec Codec = new();
        public CustomerService Customers { get; }
        public AuthService Auth { get; }
        public Setup()
        {
            Customers = new(Repository, new Pbkdf2PasswordHasher(), Repository);
            Auth = new(Customers, Store, Codec, new Issuer(), new SessionPolicy(TimeSpan.FromDays(30)), new Clock());
        }
        public async Task<AuthResult> Login()
        {
            await Customers.RegisterAsync(new(null, "TEST@example.com", "ExamplePass2026!", null), default);
            return await Auth.LoginAsync(new("test@example.com", "ExamplePass2026!"), default);
        }
    }

    [Fact]
    public async Task Registration_accepts_optional_name_and_hashes_password()
    {
        var s = new Setup();
        await s.Login();
        var customer = Assert.Single(s.Repository.Rows);
        Assert.Null(customer.Name);
        Assert.Equal("test@example.com", customer.Email.Value);
        Assert.NotEqual("ExamplePass2026!", customer.PasswordHash);
        Assert.True(new Pbkdf2PasswordHasher().Verify("ExamplePass2026!", customer.PasswordHash));
    }

    [Fact]
    public async Task Duplicate_registration_rejected_after_normalization()
    {
        var s = new Setup(); await s.Login();
        await Assert.ThrowsAsync<ConflictException>(() => s.Customers.RegisterAsync(
            new("Test", " TEST@EXAMPLE.COM ", "ExamplePass2026!", null), default));
        Assert.Single(s.Repository.Rows);
    }

    [Fact]
    public async Task Wrong_password_does_not_create_session()
    {
        var s = new Setup(); await s.Login();
        await Assert.ThrowsAsync<UnauthorizedException>(() => s.Auth.LoginAsync(
            new("test@example.com", "wrong-password"), default));
        Assert.Single(s.Store.Rows);
    }

    [Fact]
    public async Task Login_persists_hash_and_never_raw_refresh()
    {
        var s = new Setup(); var login = await s.Login();
        Assert.Equal(s.Codec.Hash(login.RawRefresh), Assert.Single(s.Store.Rows).TokenHash);
        Assert.NotEqual(login.RawRefresh, s.Store.Rows[0].TokenHash);
        Assert.Equal(Now.AddDays(30), login.ExpiresAt);
    }

    [Fact]
    public async Task Rotation_revokes_old_and_preserves_absolute_expiry()
    {
        var s = new Setup(); var login = await s.Login();
        var next = await s.Auth.RefreshAsync(login.RawRefresh, default);
        Assert.NotEqual(login.RawRefresh, next.RawRefresh);
        Assert.Equal(login.ExpiresAt, next.ExpiresAt);
        Assert.NotNull(s.Store.Rows[0].RevokedAt);
        Assert.True(s.Store.Rows[1].IsActive(Now));
        await Assert.ThrowsAsync<UnauthorizedException>(() => s.Auth.RefreshAsync(login.RawRefresh, default));
    }

    [Fact]
    public async Task Logout_blocks_refresh_and_is_idempotent()
    {
        var s = new Setup(); var login = await s.Login();
        await s.Auth.LogoutAsync(login.RawRefresh, default);
        await s.Auth.LogoutAsync(login.RawRefresh, default);
        await s.Auth.LogoutAsync(null, default);
        await Assert.ThrowsAsync<UnauthorizedException>(() => s.Auth.RefreshAsync(login.RawRefresh, default));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("random")]
    public async Task Invalid_refresh_rejected(string? raw)
    {
        var s = new Setup();
        await Assert.ThrowsAsync<UnauthorizedException>(() => s.Auth.RefreshAsync(raw, default));
    }

    [Fact]
    public void Expiry_boundary_and_revocation_are_inactive()
    {
        var token = RefreshToken.Create(CustomerId.New(), new string('A', 64), Now, Now.AddMinutes(1));
        Assert.True(token.IsActive(Now));
        Assert.False(token.IsActive(Now.AddMinutes(1)));
        token.Revoke(Now);
        Assert.False(token.IsActive(Now));
    }

    [Fact]
    public void Token_requires_valid_hash_and_future_expiry()
    {
        Assert.Throws<DomainException>(() => RefreshToken.Create(CustomerId.New(), "raw", Now, Now.AddDays(1)));
        Assert.Throws<DomainException>(() => RefreshToken.Create(CustomerId.New(), new string('A', 64), Now, Now));
    }

    [Fact]
    public void Refresh_generator_is_random_and_cookie_safe()
    {
        var codec = new RefreshTokenCodec();
        var tokens = Enumerable.Range(0, 128).Select(_ => codec.Generate()).ToArray();
        Assert.Equal(128, tokens.Distinct().Count());
        Assert.All(tokens, token => Assert.Matches("^[A-Za-z0-9_-]{43}$", token));
    }
}
