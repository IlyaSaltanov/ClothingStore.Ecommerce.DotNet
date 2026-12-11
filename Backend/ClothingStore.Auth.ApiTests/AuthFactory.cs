using System.Security.Cryptography;
using ClothingStore.Infrastructure.Persistence;
using ClothingStore.Domain.Identity;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Xunit;

namespace ClothingStore.Auth.ApiTests;

// Каждый прогон создаёт свою БД, не меняет clothingstore.
public sealed class AuthFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    private readonly string databaseName = "auth_test_" + Guid.NewGuid().ToString("N");
    private readonly string adminConnection = Environment.GetEnvironmentVariable("AUTH_TEST_POSTGRES")
        ?? "Host=localhost;Port=5433;Database=postgres;Username=postgres;Password=postgres";
    public string SigningKey { get; } = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
    public FailNextRefreshInsert Failure { get; } = new();
    public string ConnectionString => new NpgsqlConnectionStringBuilder(adminConnection)
        { Database = databaseName }.ConnectionString;

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.ConfigureAppConfiguration((_, config) => config.AddInMemoryCollection(
            new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = ConnectionString,
                ["Database:ApplyMigrationsOnStartup"] = "false",
                ["Auth:SigningKeyBase64"] = SigningKey,
                ["Auth:CookieSecure"] = "true",
                ["Auth:AllowedOrigins:0"] = "https://localhost:7166"
            }));
        builder.ConfigureServices(services =>
            services.AddDbContext<ApplicationDbContext>(o =>
                o.UseNpgsql(ConnectionString).AddInterceptors(Failure)));
    }

    public async Task InitializeAsync()
    {
        await using var connection = new NpgsqlConnection(adminConnection);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand($"CREATE DATABASE \"{databaseName}\"", connection);
        await command.ExecuteNonQueryAsync();
        await using var scope = Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        // Предварительно создай миграцию AddRefreshSessions по README.
        await db.Database.MigrateAsync();
    }

    async Task IAsyncLifetime.DisposeAsync()
    {
        await base.DisposeAsync();
        await using var connection = new NpgsqlConnection(adminConnection);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(
            $"DROP DATABASE IF EXISTS \"{databaseName}\" WITH (FORCE)", connection);
        await command.ExecuteNonQueryAsync();
    }

    public HttpClient NewClient()
    {
        var client = CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost:7166"),
            HandleCookies = false, AllowAutoRedirect = false
        });
        client.DefaultRequestHeaders.Add("Origin", "https://localhost:7166");
        return client;
    }
}

public sealed class FailNextRefreshInsert : SaveChangesInterceptor
{
    public int Armed;
    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
        DbContextEventData eventData, InterceptionResult<int> result,
        CancellationToken cancellationToken = default)
    {
        if (eventData.Context!.ChangeTracker.Entries<RefreshToken>()
            .Any(e => e.State == EntityState.Added) && Interlocked.Exchange(ref Armed, 0) == 1)
            throw new InvalidOperationException("Injected test failure");
        return ValueTask.FromResult(result);
    }
}

