using ClothingStore.Domain.Catalog;
using ClothingStore.Domain.Common;
using ClothingStore.Domain.ValueObjects;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace ClothingStore.Infrastructure.Persistence;

public static class CatalogProductSeed
{
    private const string ImageOrigin = "http://localhost:3001/images/catalog";

    public static async Task ApplyAsync(
        ApplicationDbContext db,
        IConfiguration configuration,
        CancellationToken cancellationToken = default)
    {
        if (string.Equals(configuration["Catalog:SeedDemoProducts"], "false", StringComparison.OrdinalIgnoreCase))
            return;
        // Если в базе уже есть хотя бы один товар, повторно сид не запускаю и правки из админки не трогаю.
        if (await db.Products.AnyAsync(cancellationToken))
            return;
        if (!await db.Styles.AnyAsync(cancellationToken) || !await db.Categories.AnyAsync(cancellationToken))
            return;

        foreach (var product in DemoProducts())
            db.Products.Add(product);

        await db.SaveChangesAsync(cancellationToken);
    }

    private static IEnumerable<Product> DemoProducts()
    {
        yield return Item(1, "8a1b2c3d-4e5f-6789-abcd-ef0123456789",
            "Кроссовки «Nova»", "Белые кроссовки на каждый день",
            "Низкий силуэт, мягкий ворот и светлая подошва. Сочетаются с джинсами и широкими брюками.",
            11990, 14990, true, Gender.Unisex, Season.Demi, "белый", 2,
            ["streetwear", "casual", "minimal"], ["nova", "nova-top"], "shoes", "кожа и текстиль");
        yield return Item(2, null, "Худи «Графит»", "Свободное худи с карманом-кенгуру",
            "Меланжевый футер, спущенная линия плеч и плотные манжеты. Капюшон регулируется шнурком.",
            5490, null, true, Gender.Unisex, Season.Winter, "серый", 4,
            ["streetwear", "oversized", "casual"], ["hoodie"], "clothing", "хлопковый футер");
        yield return Item(3, null, "Куртка-рубашка «Олива»", "Плотный хлопок и накладные карманы",
            "Два нагрудных кармана на пуговицах. Свободный крой позволяет носить рубашку поверх футболки или свитера.",
            6990, 8490, true, Gender.Male, Season.Demi, "оливковый", 5,
            ["streetwear", "minimal", "oversized"], ["overshirt"], "clothing", "хлопковая саржа");
        yield return Item(4, null, "Кепка «Кобальт»", "Классическая кепка из хлопка",
            "Изогнутый козырёк и регулируемая застёжка. Плотная ткань держит форму.",
            2290, null, true, Gender.Unisex, Season.Summer, "синий", 9,
            ["streetwear", "y2k"], ["cobalt-cap"], "one", "хлопок");
        yield return Item(5, null, "Джинсы «Индиго»", "Прямой крой и тёмный деним",
            "Прямые штанины, контрастная строчка и пять карманов. Плотный деним держит силуэт.",
            6490, null, false, Gender.Male, Season.Demi, "синий", 6,
            ["casual", "minimal", "vintage"], ["jeans"], "clothing", "хлопковый деним");
        yield return Item(6, null, "Поло «Бордо»", "Вязаное поло с коротким рукавом",
            "Мягкий трикотаж, отложной воротник и планка на пуговицах. Подходит к чиносам и прямым джинсам.",
            4590, null, false, Gender.Male, Season.Summer, "бордовый", 7,
            ["smart", "vintage", "casual"], ["polo"], "clothing", "хлопковый трикотаж");
        yield return Item(7, null, "Сумка «Мокко»", "Компактная сумка через плечо",
            "Основное отделение и передний карман на молнии. Длину ремня можно отрегулировать.",
            3290, null, false, Gender.Unisex, Season.Demi, "коричневый", 10,
            ["minimal", "casual", "streetwear"], ["crossbody"], "one", "нейлон");
        yield return Item(8, null, "Рубашка «Терракота»", "Укороченная рубашка с коротким рукавом",
            "Свободные рукава и один нагрудный карман. Укороченный подол хорошо сочетается с высокой посадкой.",
            3990, null, true, Gender.Female, Season.Summer, "терракотовый", 5,
            ["casual", "y2k", "vintage"], ["terracotta"], "clothing", "хлопок");
        yield return Item(9, null, "Кроссовки «Кобальт»", "Белая сетка и кобальтовые вставки",
            "Сетчатый верх, цветные накладки и светлая подошва. Низкий силуэт оставляет щиколотку открытой.",
            8790, 9990, false, Gender.Unisex, Season.Demi, "бело-синий", 2,
            ["streetwear", "y2k"], ["cobalt-sneakers"], "shoes", "текстиль и искусственная кожа");
        yield return Item(10, null, "Свитер «Полоска»", "Вязаный свитер в широкую полоску",
            "Светлые и графитовые полосы, круглая горловина и широкие манжеты. Свободная посадка.",
            5590, null, false, Gender.Female, Season.Winter, "молочно-графитовый", 7,
            ["oversized", "smart", "vintage"], ["striped-knit"], "clothing", "хлопок и шерсть");
        yield return Item(11, null, "Кепка «Песок»", "Кепка из выстиранного хлопка",
            "Матовый хлопок с лёгким винтажным эффектом, изогнутый козырёк и регулируемая застёжка.",
            2190, 2590, false, Gender.Unisex, Season.Summer, "песочный", 9,
            ["casual", "minimal", "vintage"], ["sand-cap"], "one", "хлопок");
    }

    private static Product Item(
        int index,
        string? id,
        string name,
        string shortDescription,
        string description,
        decimal price,
        decimal? oldPrice,
        bool isNew,
        Gender gender,
        Season season,
        string color,
        int category,
        string[] styles,
        string[] images,
        string sizes,
        string material)
    {
        var productId = ProductId.From(Guid.Parse(id ?? $"a9000000-0000-4000-8000-{index:D12}"));
        return Product.Create(productId, new ProductDraft(
            name,
            shortDescription,
            description,
            price,
            oldPrice,
            isNew,
            gender,
            season,
            color,
            new CategoryId(Guid.Parse($"c1000000-0000-4000-8000-{category:D12}")),
            styles.Select(StyleIdOf).ToArray(),
            images.Select((asset, sortOrder) => new ImageDraft($"{ImageOrigin}/{asset}.webp", sortOrder)).ToArray(),
            SizeRows(sizes),
            [new CharacteristicDraft(sizes == "shoes" ? "Верх" : "Материал", material)]));
    }

    private static StyleId StyleIdOf(string slug) => slug switch
    {
        "streetwear" => new StyleId(Guid.Parse("6f1c2a40-1b7e-4c1a-9a11-0c1a2b3c4d01")),
        "casual" => new StyleId(Guid.Parse("6f1c2a40-1b7e-4c1a-9a11-0c1a2b3c4d02")),
        "minimal" => new StyleId(Guid.Parse("6f1c2a40-1b7e-4c1a-9a11-0c1a2b3c4d03")),
        "y2k" => new StyleId(Guid.Parse("6f1c2a40-1b7e-4c1a-9a11-0c1a2b3c4d04")),
        "oversized" => new StyleId(Guid.Parse("6f1c2a40-1b7e-4c1a-9a11-0c1a2b3c4d05")),
        "smart" => new StyleId(Guid.Parse("6f1c2a40-1b7e-4c1a-9a11-0c1a2b3c4d06")),
        "vintage" => new StyleId(Guid.Parse("6f1c2a40-1b7e-4c1a-9a11-0c1a2b3c4d07")),
        _ => throw new InvalidOperationException($"Неизвестный стиль {slug}.")
    };

    private static VariantDraft[] SizeRows(string kind) => kind switch
    {
        "clothing" => [new("XS", 0), new("S", 3), new("M", 7), new("L", 4), new("XL", 2)],
        "shoes" => [new("39", 2), new("40", 0), new("41", 4), new("42", 2), new("43", 3), new("44", 1)],
        _ => [new("Единый", 8)]
    };
}
