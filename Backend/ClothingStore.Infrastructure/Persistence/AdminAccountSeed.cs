using ClothingStore.Application.Identity;
using ClothingStore.Domain.Identity;
using ClothingStore.Domain.ValueObjects;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace ClothingStore.Infrastructure.Persistence;

public static class AdminAccountSeed
{
    public static async Task ApplyAsync(
        ApplicationDbContext db,
        IPasswordHasher passwords,
        IConfiguration configuration,
        ILogger logger,
        CancellationToken cancellationToken = default)
    {
        var emailValue = configuration["Admin:Email"]?.Trim();
        var password = configuration["Admin:Password"];
        if (string.IsNullOrWhiteSpace(emailValue) || string.IsNullOrWhiteSpace(password))
        {
            logger.LogWarning("Администратор не создан: задайте Admin:Email и Admin:Password.");
            return;
        }

        Customer.EnsurePasswordIsAcceptable(password);
        var email = new EmailAddress(emailValue);
        var existing = await db.Customers.FirstOrDefaultAsync(customer => customer.Email == email, cancellationToken);
        if (existing is null)
        {
            var admin = Customer.Register("Администратор", email, passwords.Hash(password), address: null);
            admin.GrantAdmin();
            db.Customers.Add(admin);
        }
        else if (!existing.IsAdmin)
        {
            existing.GrantAdmin();
        }

        await db.SaveChangesAsync(cancellationToken);
    }
}
