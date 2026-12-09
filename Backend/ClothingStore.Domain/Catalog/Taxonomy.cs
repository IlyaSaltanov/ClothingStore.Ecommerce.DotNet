using ClothingStore.Domain.Common;
using ClothingStore.Domain.ValueObjects;

namespace ClothingStore.Domain.Catalog;

public sealed class Style : AggregateRoot<StyleId>
{
    private Style()
    {
        Name = "";
    }

    public string Name { get; private set; }
    public Slug Slug { get; private set; }

    public static Style Create(string name, Slug slug) => new()
    {
        Id = StyleId.New(),
        Name = TextRule.Required(name, "Укажите название стиля.", 80),
        Slug = slug
    };

    public static Style Create(StyleId id, string name, Slug slug)
    {
        var style = Create(name, slug);
        style.Id = id;
        return style;
    }
}

public sealed class Category : AggregateRoot<CategoryId>
{
    private Category()
    {
        Name = "";
    }

    public string Name { get; private set; }
    public Slug Slug { get; private set; }
    public CategoryId? ParentId { get; private set; }

    public static Category Create(string name, Slug slug, CategoryId? parentId, IReadOnlyCollection<CategoryId> parentAncestorIds)
        => Create(CategoryId.New(), name, slug, parentId, parentAncestorIds);

    public static Category Create(CategoryId id, string name, Slug slug, CategoryId? parentId, IReadOnlyCollection<CategoryId> parentAncestorIds)
    {
        var category = new Category
        {
            Id = id,
            Name = TextRule.Required(name, "Укажите название категории.", 80),
            Slug = slug
        };
        category.Move(parentId, parentAncestorIds);
        return category;
    }

    public void Move(CategoryId? parentId, IReadOnlyCollection<CategoryId> parentAncestorIds)
    {
        if (parentId == Id)
            throw new DomainException("Категория не может быть родителем самой себя.");

        if (parentId is not null && parentAncestorIds.Contains(Id))
            throw new DomainException("Категория не может стоять внутри своего потомка.");

        ParentId = parentId;
    }
}
