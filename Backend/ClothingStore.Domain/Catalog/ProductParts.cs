using ClothingStore.Domain.Common;
using ClothingStore.Domain.ValueObjects;

namespace ClothingStore.Domain.Catalog;

public sealed record ImageDraft(string Url, int SortOrder);

public sealed record VariantDraft(string Size, int Inventory);

public sealed record CharacteristicDraft(string Name, string Value);

public sealed record ProductDraft(
    string Name,
    string ShortDescription,
    string Description,
    decimal Price,
    decimal? OldPrice,
    bool IsNew,
    Gender Gender,
    Season Season,
    string Color,
    CategoryId CategoryId,
    IReadOnlyCollection<StyleId> StyleIds,
    IReadOnlyCollection<ImageDraft> Images,
    IReadOnlyCollection<VariantDraft> Variants,
    IReadOnlyCollection<CharacteristicDraft> Characteristics);

public sealed class ProductImage
{
    private ProductImage()
    {
        Url = default;
    }

    internal ProductImage(ImageUrl url, int sortOrder)
    {
        if (sortOrder < 0)
            throw new DomainException("Порядок фотографии не бывает отрицательным.");

        Id = Guid.NewGuid();
        Url = url;
        SortOrder = sortOrder;
    }

    public Guid Id { get; private set; }
    public ProductId ProductId { get; private set; }
    public ImageUrl Url { get; private set; }
    public int SortOrder { get; private set; }
}

public sealed class ProductVariant
{
    private ProductVariant()
    {
        Size = default;
        Stock = default;
    }

    internal ProductVariant(SizeLabel size, StockQuantity stock)
    {
        Id = Guid.NewGuid();
        Size = size;
        Stock = stock;
    }

    public Guid Id { get; private set; }
    public ProductId ProductId { get; private set; }
    public SizeLabel Size { get; private set; }
    public StockQuantity Stock { get; private set; }

    internal void SetStock(StockQuantity stock) => Stock = stock;

    internal void Withdraw(int quantity)
    {
        if (Stock.Value < quantity)
            throw new DomainException($"Размера {Size} не хватает на складе.");

        Stock = Stock.Decrease(quantity);
    }

    internal void Restock(int quantity) => Stock = Stock.Increase(quantity);
}

public sealed class ProductCharacteristic
{
    private ProductCharacteristic()
    {
        Name = "";
        Value = "";
    }

    internal ProductCharacteristic(string name, string value)
    {
        Id = Guid.NewGuid();
        Name = TextRule.Required(name, "Укажите название характеристики.", 80);
        Value = TextRule.Required(value, "Укажите значение характеристики.", 200);
    }

    public Guid Id { get; private set; }
    public ProductId ProductId { get; private set; }
    public string Name { get; private set; }
    public string Value { get; private set; }
}

public sealed class ProductStyleLink
{
    private ProductStyleLink()
    {
        StyleId = default;
    }

    internal ProductStyleLink(StyleId styleId)
    {
        StyleId = styleId;
    }

    public ProductId ProductId { get; private set; }
    public StyleId StyleId { get; private set; }
}
