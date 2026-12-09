using System.Security.Cryptography;
using ClothingStore.Application.Identity;
using ClothingStore.Domain.Catalog;
using ClothingStore.Domain.Common;
using ClothingStore.Domain.ValueObjects;
using Microsoft.EntityFrameworkCore;

namespace ClothingStore.Infrastructure.Persistence;

public sealed class Pbkdf2PasswordHasher : IPasswordHasher
{
    private const int Iterations = 100_000;

    public string Hash(string password)
    {
        var salt = RandomNumberGenerator.GetBytes(16);
        var hash = Rfc2898DeriveBytes.Pbkdf2(password, salt, Iterations, HashAlgorithmName.SHA256, 32);
        return $"pbkdf2${Convert.ToBase64String(salt)}${Convert.ToBase64String(hash)}";
    }

    public bool Verify(string password, string passwordHash)
    {
        var parts = passwordHash.Split('$');
        if (parts.Length != 3 || parts[0] != "pbkdf2")
            return false;

        var salt = Convert.FromBase64String(parts[1]);
        var expected = Convert.FromBase64String(parts[2]);
        var actual = Rfc2898DeriveBytes.Pbkdf2(password, salt, Iterations, HashAlgorithmName.SHA256, 32);
        return CryptographicOperations.FixedTimeEquals(actual, expected);
    }
}

public static class CatalogTaxonomySeed
{
    public static async Task ApplyAsync(ApplicationDbContext db, CancellationToken cancellationToken = default)
    {
        if (await db.Styles.AnyAsync(cancellationToken))
            return;

        var styles = new (string Id, string Name, string Slug)[]
        {
            ("6f1c2a40-1b7e-4c1a-9a11-0c1a2b3c4d01", "Стритвир", "streetwear"),
            ("6f1c2a40-1b7e-4c1a-9a11-0c1a2b3c4d02", "Кэжуал", "casual"),
            ("6f1c2a40-1b7e-4c1a-9a11-0c1a2b3c4d03", "Минимализм", "minimal"),
            ("6f1c2a40-1b7e-4c1a-9a11-0c1a2b3c4d04", "Y2K", "y2k"),
            ("6f1c2a40-1b7e-4c1a-9a11-0c1a2b3c4d05", "Оверсайз", "oversized"),
            ("6f1c2a40-1b7e-4c1a-9a11-0c1a2b3c4d06", "Смарт", "smart"),
            ("6f1c2a40-1b7e-4c1a-9a11-0c1a2b3c4d07", "Винтаж", "vintage")
        };

        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        foreach (var (id, name, slug) in styles)
            db.Styles.Add(Style.Create(new StyleId(Guid.Parse(id)), name, new Slug(slug)));

        db.Categories.AddRange(
            CategoryOf(1, "Обувь", "shoes", null),
            CategoryOf(3, "Одежда", "clothing", null),
            CategoryOf(8, "Аксессуары", "accessories", null));
        await db.SaveChangesAsync(cancellationToken);

        db.Categories.AddRange(
            CategoryOf(2, "Кроссовки", "sneakers", 1),
            CategoryOf(4, "Худи", "hoodies", 3),
            CategoryOf(5, "Рубашки", "shirts", 3),
            CategoryOf(6, "Джинсы", "jeans", 3),
            CategoryOf(7, "Трикотаж", "knitwear", 3),
            CategoryOf(9, "Кепки", "caps", 8),
            CategoryOf(10, "Сумки", "bags", 8));
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
    }

    private static Category CategoryOf(int index, string name, string slug, int? parent) =>
        Category.Create(
            new CategoryId(CategoryGuid(index)),
            name,
            new Slug(slug),
            parent is null ? null : new CategoryId(CategoryGuid(parent.Value)),
            []);

    private static Guid CategoryGuid(int index) => Guid.Parse($"c1000000-0000-4000-8000-{index:D12}");
}
