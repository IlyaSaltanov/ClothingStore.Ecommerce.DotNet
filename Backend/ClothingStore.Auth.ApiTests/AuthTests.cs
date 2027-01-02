using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using ClothingStore.Application.Identity;
using ClothingStore.Domain.Identity;
using ClothingStore.Infrastructure;
using ClothingStore.Domain.Common;
using ClothingStore.Domain.ValueObjects;
using ClothingStore.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;
using Microsoft.Net.Http.Headers;
using Xunit;

namespace ClothingStore.Auth.ApiTests;

public sealed class AuthTests(AuthFactory factory) : IClassFixture<AuthFactory>
{
    private const string Password = "ExamplePass2026!";
    private sealed record Session(Guid UserId, string Email, string Access, string Refresh);

    [Fact]
    public async Task Shopping_requires_the_cart_owners_access_token()
    {
        using var client = factory.NewClient();
        var owner = await LoginNewUser();
        var other = await LoginNewUser();
        var path = $"/api/carts/{owner.UserId}";
        using var anonymous = await client.GetAsync(path);
        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.StatusCode);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", other.Access);
        using var foreign = await client.GetAsync(path);
        Assert.Equal(HttpStatusCode.Forbidden, foreign.StatusCode);
        using var checkout = await client.PostAsJsonAsync("/api/checkouts",
            new { customerId = owner.UserId, address = "Москва, Мира, 1", method = "card" });
        Assert.Equal(HttpStatusCode.Forbidden, checkout.StatusCode);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", owner.Access);
        using var own = await client.GetAsync(path);
        Assert.Equal(HttpStatusCode.OK, own.StatusCode);
    }

    private async Task<Session> LoginNewUser(string? name = "Михаил")
    {
        using var client = factory.NewClient();
        var email = $"qa-{Guid.NewGuid():N}@example.test";
        using var register = await client.PostAsJsonAsync("/api/auth/register",
            new { email, password = Password, name });
        Assert.Equal(HttpStatusCode.Created, register.StatusCode);
        var user = (await register.Content.ReadFromJsonAsync<CurrentCustomerResponse>())!;
        using var login = await client.PostAsJsonAsync("/api/auth/login",
            new { email, password = Password });
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
        var token = (await login.Content.ReadFromJsonAsync<AccessTokenResponse>())!;
        Assert.Equal("Bearer", token.TokenType);
        Assert.Equal(900, token.ExpiresIn);
        return new(user.Id, email, token.AccessToken, Cookie(login).Value.ToString());
    }

    private static SetCookieHeaderValue Cookie(HttpResponseMessage response) =>
        SetCookieHeaderValue.ParseList(response.Headers.GetValues("Set-Cookie").ToList())
            .Single(x => x.Name == "refreshToken");

    private async Task<HttpResponseMessage> PostCookie(string path, string? raw)
    {
        using var client = factory.NewClient();
        using var request = new HttpRequestMessage(HttpMethod.Post, path);
        if (raw is not null) request.Headers.Add("Cookie", $"refreshToken={raw}");
        return await client.SendAsync(request);
    }

    [Fact]
    public async Task Registration_login_and_hashes_are_saved()
    {
        var session = await LoginNewUser();
        await using var scope = factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var user = await db.Customers.SingleAsync(x => x.Id == new CustomerId(session.UserId));
        Assert.NotEqual(Password, user.PasswordHash);
        var refresh = await db.RefreshTokens.SingleAsync(x => x.CustomerId == user.Id);
        Assert.Equal(new RefreshTokenCodec().Hash(session.Refresh), refresh.TokenHash);
        Assert.NotEqual(session.Refresh, refresh.TokenHash);
    }

    [Fact]
    public async Task Duplicate_email_is_case_insensitive_and_returns_409()
    {
        var session = await LoginNewUser();
        using var client = factory.NewClient();
        using var response = await client.PostAsJsonAsync("/api/auth/register",
            new { email = " " + session.Email.ToUpperInvariant() + " ", password = Password });
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    [Fact]
    public async Task Invalid_fields_and_json_return_400()
    {
        using var client = factory.NewClient();
        using var fields = await client.PostAsJsonAsync("/api/auth/register",
            new { email = "bad", password = "short" });
        Assert.Equal(HttpStatusCode.BadRequest, fields.StatusCode);
        using var malformed = await client.PostAsync("/api/auth/register",
            new StringContent("{", Encoding.UTF8, "application/json"));
        Assert.Equal(HttpStatusCode.BadRequest, malformed.StatusCode);
    }

    [Fact]
    public async Task Wrong_password_and_unknown_user_return_same_error()
    {
        var session = await LoginNewUser();
        using var client = factory.NewClient();
        using var wrong = await client.PostAsJsonAsync("/api/auth/login",
            new { email = session.Email, password = "WrongPassword2026!" });
        using var missing = await client.PostAsJsonAsync("/api/auth/login",
            new { email = "missing-" + session.Email, password = Password });
        Assert.Equal(HttpStatusCode.Unauthorized, wrong.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, missing.StatusCode);
        Assert.Equal(await wrong.Content.ReadAsStringAsync(), await missing.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Refresh_rotates_and_old_token_cannot_be_reused()
    {
        var session = await LoginNewUser();
        using var response = await PostCookie("/api/auth/refresh", session.Refresh);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var next = Cookie(response);
        Assert.NotEqual(session.Refresh, next.Value.ToString());
        Assert.True(next.HttpOnly);
        Assert.True(next.Secure);
        Assert.Equal(Microsoft.Net.Http.Headers.SameSiteMode.Lax, next.SameSite);
        Assert.Equal("/api/auth", next.Path.ToString());
        using var retry = await PostCookie("/api/auth/refresh", session.Refresh);
        Assert.Equal(HttpStatusCode.Unauthorized, retry.StatusCode);
        await using var scope = factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var rows = await db.RefreshTokens.Where(x => x.CustomerId == new CustomerId(session.UserId)).ToListAsync();
        Assert.Equal(2, rows.Count);
        var old = rows.Single(x => x.TokenHash == new RefreshTokenCodec().Hash(session.Refresh));
        var current = rows.Single(x => x.TokenHash == new RefreshTokenCodec().Hash(next.Value.ToString()));
        Assert.NotNull(old.RevokedAt);
        Assert.Null(current.RevokedAt);
        Assert.Equal(old.ExpiresAt, current.ExpiresAt);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("random-invalid-token")]
    public async Task Missing_or_unknown_refresh_returns_401(string? token)
    {
        using var response = await PostCookie("/api/auth/refresh", token);
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Expired_refresh_returns_401()
    {
        var session = await LoginNewUser();
        await using var scope = factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var now = DateTimeOffset.UtcNow;
        await db.RefreshTokens.Where(x => x.CustomerId == new CustomerId(session.UserId))
            .ExecuteUpdateAsync(set => set
                .SetProperty(x => x.CreatedAt, now.AddDays(-2))
                .SetProperty(x => x.ExpiresAt, now.AddDays(-1)));
        using var response = await PostCookie("/api/auth/refresh", session.Refresh);
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Concurrent_refresh_has_exactly_one_winner()
    {
        var session = await LoginNewUser();
        var responses = await Task.WhenAll(
            PostCookie("/api/auth/refresh", session.Refresh),
            PostCookie("/api/auth/refresh", session.Refresh));
        try
        {
            Assert.Single(responses.Where(x => x.StatusCode == HttpStatusCode.OK));
            Assert.Single(responses.Where(x => x.StatusCode == HttpStatusCode.Unauthorized));
            await using var scope = factory.Services.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            Assert.Equal(1, await db.RefreshTokens.CountAsync(x =>
                x.CustomerId == new CustomerId(session.UserId) && x.RevokedAt == null));
        }
        finally { foreach (var response in responses) response.Dispose(); }
    }

    [Fact]
    public async Task Failed_insert_rolls_back_old_token_revocation()
    {
        var session = await LoginNewUser();
        factory.Failure.Armed = 1;
        using var response = await PostCookie("/api/auth/refresh", session.Refresh);
        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        await using var scope = factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var old = await db.RefreshTokens.SingleAsync(x => x.CustomerId == new CustomerId(session.UserId));
        Assert.Null(old.RevokedAt);
        using var retry = await PostCookie("/api/auth/refresh", session.Refresh);
        Assert.Equal(HttpStatusCode.OK, retry.StatusCode);
    }

    [Fact]
    public async Task Logout_expires_cookie_and_blocks_refresh()
    {
        var session = await LoginNewUser();
        using var response = await PostCookie("/api/auth/logout", session.Refresh);
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var cookie = Cookie(response);
        Assert.Equal("/api/auth", cookie.Path.ToString());
        Assert.True(cookie.Expires <= DateTimeOffset.UtcNow || cookie.MaxAge == TimeSpan.Zero);
        using var refresh = await PostCookie("/api/auth/refresh", session.Refresh);
        Assert.Equal(HttpStatusCode.Unauthorized, refresh.StatusCode);
        using var again = await PostCookie("/api/auth/logout", session.Refresh);
        Assert.Equal(HttpStatusCode.NoContent, again.StatusCode);
    }

    [Fact]
    public async Task Me_requires_access_and_returns_only_public_fields()
    {
        using var client = factory.NewClient();
        using var denied = await client.GetAsync("/api/users/me");
        Assert.Equal(HttpStatusCode.Unauthorized, denied.StatusCode);
        var session = await LoginNewUser(null);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", session.Access);
        using var response = await client.GetAsync("/api/users/me");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(new[] { "email", "id", "name", "role" },
            json.RootElement.EnumerateObject().Select(x => x.Name).OrderBy(x => x).ToArray());
        Assert.Equal(session.UserId, json.RootElement.GetProperty("id").GetGuid());
        Assert.Equal(JsonValueKind.Null, json.RootElement.GetProperty("name").ValueKind);
        Assert.Equal("customer", json.RootElement.GetProperty("role").GetString());
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task Expired_or_wrongly_signed_access_returns_401(bool expired)
    {
        var session = await LoginNewUser();
        var key = expired ? Convert.FromBase64String(factory.SigningKey) : new byte[32];
        var now = DateTime.UtcNow;
        var token = new JwtSecurityToken("ClothingStore", "ClothingStore.Frontend",
            [new Claim("sub", session.UserId.ToString())], now.AddHours(-2),
            expired ? now.AddHours(-1) : now.AddHours(1),
            new SigningCredentials(new SymmetricSecurityKey(key), SecurityAlgorithms.HmacSha256));
        using var client = factory.NewClient();
        client.DefaultRequestHeaders.Authorization = new("Bearer", new JwtSecurityTokenHandler().WriteToken(token));
        using var result = await client.GetAsync("/api/users/me");
        Assert.Equal(HttpStatusCode.Unauthorized, result.StatusCode);
    }

    [Fact]
    public async Task Untrusted_origin_is_rejected()
    {
        using var client = factory.NewClient();
        client.DefaultRequestHeaders.Remove("Origin");
        client.DefaultRequestHeaders.Add("Origin", "https://untrusted.example");
        using var result = await client.PostAsync("/api/auth/logout", null);
        Assert.Equal(HttpStatusCode.Forbidden, result.StatusCode);
    }

    [Fact]
    public async Task Concurrent_registration_creates_one_user()
    {
        using var a = factory.NewClient();
        using var b = factory.NewClient();
        var email = $"race-{Guid.NewGuid():N}@example.test";
        var responses = await Task.WhenAll(
            a.PostAsJsonAsync("/api/auth/register", new { email, password = Password }),
            b.PostAsJsonAsync("/api/auth/register", new { email, password = Password }));
        try
        {
            Assert.Single(responses.Where(x => x.StatusCode == HttpStatusCode.Created));
            Assert.Single(responses.Where(x => x.StatusCode == HttpStatusCode.Conflict));
            await using var scope = factory.Services.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            Assert.Equal(1, await db.Customers.CountAsync(x => x.Email == new EmailAddress(email)));
        }
        finally { foreach (var response in responses) response.Dispose(); }
    }

    [Fact]
    public async Task Logout_does_not_revoke_another_session()
    {
        var a = await LoginNewUser();
        using var client = factory.NewClient();
        using var login = await client.PostAsJsonAsync("/api/auth/login",
            new { email = a.Email, password = Password });
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
        var b = Cookie(login).Value.ToString();
        using var logout = await PostCookie("/api/auth/logout", a.Refresh);
        Assert.Equal(HttpStatusCode.NoContent, logout.StatusCode);
        using var refresh = await PostCookie("/api/auth/refresh", b);
        Assert.Equal(HttpStatusCode.OK, refresh.StatusCode);
    }

    [Fact]
    public async Task Catalog_writes_require_an_admin_token()
    {
        using var client = factory.NewClient();
        using var anonymous = await client.PostAsJsonAsync("/api/styles", new { name = "Тест", slug = "test-style" });
        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.StatusCode);

        var customer = await LoginNewUser();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", customer.Access);
        using var forbidden = await client.PostAsJsonAsync("/api/products", new { name = "Худи" });
        Assert.Equal(HttpStatusCode.Forbidden, forbidden.StatusCode);

        var admin = await LoginAdmin();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", admin.Access);
        using var created = await client.PostAsJsonAsync("/api/styles", new { name = "Тестовый стиль", slug = $"qa-{Guid.NewGuid():N}"[..20] });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);

        using var me = await client.GetAsync("/api/users/me");
        Assert.Equal(HttpStatusCode.OK, me.StatusCode);
        var profile = await me.Content.ReadFromJsonAsync<CurrentCustomerResponse>();
        Assert.Equal("admin", profile!.Role);
    }

    [Fact]
    public async Task Demo_catalog_seed_does_not_overwrite_existing_products()
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var configuration = scope.ServiceProvider.GetRequiredService<IConfiguration>();
        await CatalogTaxonomySeed.ApplyAsync(db);
        await CatalogProductSeed.ApplyAsync(db, configuration);
        var product = await db.Products
            .Include(item => item.Styles)
            .Include(item => item.Images)
            .Include(item => item.Variants)
            .Include(item => item.Characteristics)
            .FirstAsync(item => item.Name != "Кроссовки «Nova»");
        var original = new ClothingStore.Domain.Catalog.ProductDraft(
            product.Name,
            product.ShortDescription,
            product.Description,
            product.Price.Amount,
            product.OldPrice?.Amount,
            product.IsNew,
            product.Gender,
            product.Season,
            product.Color,
            product.CategoryId,
            product.Styles.Select(style => style.StyleId).ToArray(),
            product.Images.Select(image => new ClothingStore.Domain.Catalog.ImageDraft(image.Url.Value, image.SortOrder)).ToArray(),
            product.Variants.Select(variant => new ClothingStore.Domain.Catalog.VariantDraft(variant.Size.Value, variant.Stock.Value)).ToArray(),
            product.Characteristics.Select(item => new ClothingStore.Domain.Catalog.CharacteristicDraft(item.Name, item.Value)).ToArray());
        product.Edit(original with { Name = "Товар после правки админки" });
        await db.SaveChangesAsync();

        await CatalogProductSeed.ApplyAsync(db, configuration);
        await db.Entry(product).ReloadAsync();
        Assert.Equal("Товар после правки админки", product.Name);
        product.Edit(original);
        await db.SaveChangesAsync();
    }

    [Fact]
    public async Task Order_history_includes_product_names()
    {
        await using (var scope = factory.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            await CatalogTaxonomySeed.ApplyAsync(db);
            await CatalogProductSeed.ApplyAsync(db, scope.ServiceProvider.GetRequiredService<IConfiguration>());
        }

        var customer = await LoginNewUser();
        using var client = factory.NewClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", customer.Access);
        using var added = await client.PostAsJsonAsync($"/api/carts/{customer.UserId}/items",
            new { productId = Guid.Parse("8a1b2c3d-4e5f-6789-abcd-ef0123456789"), size = "41", quantity = 1 });
        Assert.Equal(HttpStatusCode.OK, added.StatusCode);
        using var checkout = await client.PostAsJsonAsync("/api/checkouts",
            new { customerId = customer.UserId, address = "Москва, Мира, 1", method = "card" });
        Assert.Equal(HttpStatusCode.Created, checkout.StatusCode);
        using var orders = await client.GetAsync($"/api/customers/{customer.UserId}/orders");
        Assert.Equal(HttpStatusCode.OK, orders.StatusCode);
        using var json = JsonDocument.Parse(await orders.Content.ReadAsStringAsync());
        Assert.Equal("Кроссовки «Nova»", json.RootElement[0].GetProperty("lines")[0].GetProperty("name").GetString());
    }

    [Fact]
    public async Task Public_catalog_endpoints_stay_readable_without_a_token()
    {
        using var client = factory.NewClient();
        using var products = await client.GetAsync("/api/products");
        using var styles = await client.GetAsync("/api/styles");
        using var categories = await client.GetAsync("/api/categories");
        Assert.Equal(HttpStatusCode.OK, products.StatusCode);
        Assert.Equal(HttpStatusCode.OK, styles.StatusCode);
        Assert.Equal(HttpStatusCode.OK, categories.StatusCode);
    }

    private async Task<Session> LoginAdmin()
    {
        var email = $"admin-{Guid.NewGuid():N}@example.test";
        await using (var scope = factory.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher>();
            var admin = ClothingStore.Domain.Identity.Customer.Register("Админ", new EmailAddress(email), hasher.Hash(Password), null);
            admin.GrantAdmin();
            db.Customers.Add(admin);
            await db.SaveChangesAsync();
        }

        using var client = factory.NewClient();
        using var login = await client.PostAsJsonAsync("/api/auth/login", new { email, password = Password });
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
        var token = (await login.Content.ReadFromJsonAsync<AccessTokenResponse>())!;
        using var meClient = factory.NewClient();
        meClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token.AccessToken);
        var profile = (await meClient.GetFromJsonAsync<CurrentCustomerResponse>("/api/users/me"))!;
        return new(profile.Id, email, token.AccessToken, Cookie(login).Value.ToString());
    }
}

