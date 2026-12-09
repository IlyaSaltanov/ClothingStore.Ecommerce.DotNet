namespace ClothingStore.Application.Catalog;

public sealed record ImageCommand(string Url, int SortOrder);
public sealed record SizeCommand(string Size, int Inventory);
public sealed record CharacteristicCommand(string Name, string Value);

public sealed record UpsertProductCommand(
    string Name,
    string ShortDescription,
    string Description,
    decimal Price,
    decimal? OldPrice,
    bool IsNew,
    string Gender,
    string Season,
    string Color,
    Guid CategoryId,
    IReadOnlyList<Guid>? StyleIds,
    IReadOnlyList<ImageCommand>? Images,
    IReadOnlyList<SizeCommand>? Sizes,
    IReadOnlyList<CharacteristicCommand>? Characteristics);

public sealed record CreateStyleCommand(string Name, string Slug);
public sealed record CreateCategoryCommand(string Name, string Slug, Guid? ParentId);

public sealed record ImageDetails(string Url, int SortOrder);
public sealed record SizeDetails(string Size, int Inventory);
public sealed record CharacteristicDetails(string Name, string Value);

public sealed record ProductDetails(
    Guid Id,
    string Name,
    string ShortDescription,
    string Description,
    decimal Price,
    decimal? OldPrice,
    int? DiscountPercent,
    bool IsNew,
    string Gender,
    string Season,
    string Color,
    Guid CategoryId,
    IReadOnlyList<Guid> StyleIds,
    IReadOnlyList<ImageDetails> Images,
    IReadOnlyList<SizeDetails> Sizes,
    IReadOnlyList<CharacteristicDetails> Characteristics,
    DateTimeOffset CreatedAt);

public sealed record StyleDetails(Guid Id, string Name, string Slug);
public sealed record CategoryDetails(Guid Id, string Name, string Slug, Guid? ParentId);
