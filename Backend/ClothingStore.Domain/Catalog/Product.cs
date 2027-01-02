using ClothingStore.Domain.Common;
using ClothingStore.Domain.ValueObjects;

namespace ClothingStore.Domain.Catalog;

public sealed record ProductCreated(ProductId ProductId) : IDomainEvent
{
    public DateTimeOffset OccurredAt { get; } = DateTimeOffset.UtcNow;
}

public sealed record StockWithdrawn(ProductId ProductId, string Size, int Quantity) : IDomainEvent
{
    public DateTimeOffset OccurredAt { get; } = DateTimeOffset.UtcNow;
}

public sealed class Product : AggregateRoot<ProductId>
{
    private readonly List<ProductVariant> _variants = [];
    private readonly List<ProductImage> _images = [];
    private readonly List<ProductCharacteristic> _characteristics = [];
    private readonly List<ProductStyleLink> _styles = [];

    private Product()
    {
        Name = "";
        ShortDescription = "";
        Description = "";
        Color = "";
    }

    public string Name { get; private set; }
    public string ShortDescription { get; private set; }
    public string Description { get; private set; }
    public Money Price { get; private set; }
    public Money? OldPrice { get; private set; }
    public bool IsNew { get; private set; }
    public Gender Gender { get; private set; }
    public Season Season { get; private set; }
    public string Color { get; private set; }
    public CategoryId CategoryId { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }
    public int Version { get; private set; }

    public IReadOnlyCollection<ProductVariant> Variants => _variants;
    public IReadOnlyCollection<ProductImage> Images => _images;
    public IReadOnlyCollection<ProductCharacteristic> Characteristics => _characteristics;
    public IReadOnlyCollection<ProductStyleLink> Styles => _styles;

    public int? DiscountPercent => Pricing.DiscountPercent(Price, OldPrice);

    public static Product Create(ProductDraft draft)
    {
        var product = new Product
        {
            Id = ProductId.New(),
            CreatedAt = DateTimeOffset.UtcNow
        };
        product.Apply(draft);
        product.Raise(new ProductCreated(product.Id));
        return product;
    }

    public static Product Create(ProductId id, ProductDraft draft)
    {
        var product = Create(draft);
        product.Id = id;
        return product;
    }

    public void Edit(ProductDraft draft) => Apply(draft);

    public int Available(SizeLabel size) => FindVariant(size).Stock.Value;

    public void Withdraw(SizeLabel size, int quantity)
    {
        FindVariant(size).Withdraw(quantity);
        Touch();
        Raise(new StockWithdrawn(Id, size.Value, quantity));
    }

    public void Restock(SizeLabel size, int quantity)
    {
        FindVariant(size).Restock(quantity);
        Touch();
    }

    private void Apply(ProductDraft draft)
    {
        var name = TextRule.Required(draft.Name, "Укажите название товара.", 200);
        var shortDescription = TextRule.Required(draft.ShortDescription, "Заполните краткое описание.", 300);
        var description = TextRule.Required(draft.Description, "Заполните описание.", 4000);
        var color = TextRule.Required(draft.Color, "Укажите цвет.", 80);
        if (draft.CategoryId == default)
            throw new DomainException("Выберите категорию.");

        var price = new Money(draft.Price);
        Money? oldPrice = draft.OldPrice is null ? null : new Money(draft.OldPrice.Value);
        Pricing.Ensure(price, oldPrice);
        var styles = BuildStyles(draft.StyleIds);
        var images = BuildImages(draft.Images);
        var variants = BuildVariants(draft.Variants);
        var characteristics = BuildCharacteristics(draft.Characteristics);

        Name = name;
        ShortDescription = shortDescription;
        Description = description;
        Color = color;
        Price = price;
        OldPrice = oldPrice;
        IsNew = draft.IsNew;
        Gender = draft.Gender;
        Season = draft.Season;
        CategoryId = draft.CategoryId;
        AssignStyles(styles);
        Replace(_images, images);
        AssignVariants(variants);
        Replace(_characteristics, characteristics);
        Touch();
    }

    private static List<ProductStyleLink> BuildStyles(IReadOnlyCollection<StyleId> styleIds)
    {
        var distinct = styleIds.Distinct().ToArray();
        if (distinct.Length == 0)
            throw new DomainException("Выберите хотя бы один стиль.");
        if (distinct.Length != styleIds.Count)
            throw new DomainException("Стиль указан дважды.");

        return distinct.Select(styleId => new ProductStyleLink(styleId)).ToList();
    }

    private static List<ProductImage> BuildImages(IReadOnlyCollection<ImageDraft> images)
    {
        if (images.Count == 0)
            throw new DomainException("Добавьте фотографию.");

        return images
            .OrderBy(image => image.SortOrder)
            .Select(image => new ProductImage(new ImageUrl(image.Url), image.SortOrder))
            .ToList();
    }

    private static List<ProductVariant> BuildVariants(IReadOnlyCollection<VariantDraft> variants)
    {
        if (variants.Count == 0)
            throw new DomainException("Добавьте хотя бы один размер.");

        var sizes = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var built = new List<ProductVariant>();
        foreach (var variant in variants)
        {
            var size = new SizeLabel(variant.Size);
            if (!sizes.Add(size.Value))
                throw new DomainException("Размер уже есть у товара.");

            built.Add(new ProductVariant(size, new StockQuantity(variant.Inventory)));
        }

        return built;
    }

    private static List<ProductCharacteristic> BuildCharacteristics(IReadOnlyCollection<CharacteristicDraft> characteristics) =>
        characteristics.Select(characteristic => new ProductCharacteristic(characteristic.Name, characteristic.Value)).ToList();

    private void AssignStyles(List<ProductStyleLink> next)
    {
        var wanted = next.Select(link => link.StyleId).ToHashSet();
        _styles.RemoveAll(link => !wanted.Contains(link.StyleId));
        foreach (var styleId in wanted)
        {
            if (_styles.All(link => link.StyleId != styleId))
                _styles.Add(new ProductStyleLink(styleId));
        }
    }

    private void AssignVariants(List<ProductVariant> next)
    {
        var wanted = next.Select(variant => variant.Size.Value).ToHashSet(StringComparer.OrdinalIgnoreCase);
        _variants.RemoveAll(variant => !wanted.Contains(variant.Size.Value));
        foreach (var variant in next)
        {
            var existing = _variants.FirstOrDefault(item =>
                string.Equals(item.Size.Value, variant.Size.Value, StringComparison.OrdinalIgnoreCase));
            if (existing is null)
                _variants.Add(variant);
            else
                existing.SetStock(variant.Stock);
        }
    }

    private static void Replace<T>(List<T> current, List<T> next)
    {
        current.Clear();
        current.AddRange(next);
    }

    private ProductVariant FindVariant(SizeLabel size)
    {
        return _variants.FirstOrDefault(variant => string.Equals(variant.Size.Value, size.Value, StringComparison.OrdinalIgnoreCase))
            ?? throw new DomainException("Такого размера нет у товара.");
    }

    private void Touch()
    {
        UpdatedAt = DateTimeOffset.UtcNow;
        Version++;
    }
}

public static class Pricing
{
    public static void Ensure(Money price, Money? oldPrice)
    {
        if (price.Amount <= 0)
            throw new DomainException("Цена должна быть больше нуля.");

        if (oldPrice is null)
            return;

        if (oldPrice.Value.Amount <= price.Amount)
            throw new DomainException("Старая цена должна быть выше текущей.");

        var discount = DiscountPercent(price, oldPrice);
        if (discount is < 1 or > 99)
            throw new DomainException("Округлённая скидка должна быть от 1 до 99%.");
    }

    public static int? DiscountPercent(Money price, Money? oldPrice)
    {
        if (oldPrice is null || oldPrice.Value.Amount <= 0)
            return null;

        return (int)Math.Round(
            (oldPrice.Value.Amount - price.Amount) / oldPrice.Value.Amount * 100m,
            MidpointRounding.AwayFromZero);
    }
}
