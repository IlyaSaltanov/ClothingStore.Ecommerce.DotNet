using ClothingStore.Domain;
using ClothingStore.Domain.Catalog;
using ClothingStore.Domain.Common;
using ClothingStore.Domain.ValueObjects;

namespace ClothingStore.Application.Catalog;

public sealed class ProductService(
    IProductRepository products,
    ICategoryRepository categories,
    IStyleRepository styles,
    IUnitOfWork unitOfWork)
{
    public async Task<IReadOnlyList<ProductDetails>> ListAsync(CancellationToken cancellationToken)
    {
        var items = await products.ListAsync(cancellationToken);
        return items.Select(ProductMapper.ToDetails).ToArray();
    }

    public async Task<ProductDetails> GetAsync(Guid id, CancellationToken cancellationToken)
    {
        var product = await products.FindAsync(ProductId.From(id), cancellationToken)
            ?? throw new NotFoundException("Товар не найден.");
        return ProductMapper.ToDetails(product);
    }

    public async Task<ProductDetails> CreateAsync(UpsertProductCommand command, CancellationToken cancellationToken)
    {
        var product = Product.Create(await DraftAsync(command, cancellationToken));
        await products.AddAsync(product, cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return ProductMapper.ToDetails(product);
    }

    public async Task<ProductDetails> UpdateAsync(Guid id, UpsertProductCommand command, CancellationToken cancellationToken)
    {
        var product = await products.FindAsync(ProductId.From(id), cancellationToken)
            ?? throw new NotFoundException("Товар не найден.");
        product.Edit(await DraftAsync(command, cancellationToken));
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return ProductMapper.ToDetails(product);
    }

    private async Task<ProductDraft> DraftAsync(UpsertProductCommand command, CancellationToken cancellationToken)
    {
        var categoryId = CategoryId.From(command.CategoryId);
        if (await categories.FindAsync(categoryId, cancellationToken) is null)
            throw new NotFoundException("Категория не найдена.");

        var styleIds = (command.StyleIds ?? []).Select(StyleId.From).ToArray();
        foreach (var styleId in styleIds.Distinct())
        {
            if (await styles.FindAsync(styleId, cancellationToken) is null)
                throw new NotFoundException("Один из стилей не найден.");
        }

        return new ProductDraft(
            command.Name,
            command.ShortDescription,
            command.Description,
            command.Price,
            command.OldPrice,
            command.IsNew,
            Genders.Parse(command.Gender),
            Seasons.Parse(command.Season),
            command.Color,
            categoryId,
            styleIds,
            (command.Images ?? []).Select(image => new ImageDraft(image.Url, image.SortOrder)).ToArray(),
            (command.Sizes ?? []).Select(size => new VariantDraft(size.Size, size.Inventory)).ToArray(),
            (command.Characteristics ?? []).Select(item => new CharacteristicDraft(item.Name, item.Value)).ToArray());
    }
}

public sealed class TaxonomyService(ICategoryRepository categories, IStyleRepository styles, IUnitOfWork unitOfWork)
{
    public async Task<IReadOnlyList<StyleDetails>> ListStylesAsync(CancellationToken cancellationToken)
    {
        var items = await styles.ListAsync(cancellationToken);
        return items.Select(style => new StyleDetails(style.Id.Value, style.Name, style.Slug.Value)).ToArray();
    }

    public async Task<StyleDetails> CreateStyleAsync(CreateStyleCommand command, CancellationToken cancellationToken)
    {
        var slug = new Slug(command.Slug);
        if (await styles.FindBySlugAsync(slug, cancellationToken) is not null)
            throw new ConflictException("Стиль с таким адресом уже существует.");

        var style = Style.Create(command.Name, slug);
        await styles.AddAsync(style, cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return new StyleDetails(style.Id.Value, style.Name, style.Slug.Value);
    }

    public async Task<IReadOnlyList<CategoryDetails>> ListCategoriesAsync(CancellationToken cancellationToken)
    {
        var items = await categories.ListAsync(cancellationToken);
        return items.Select(ToDetails).ToArray();
    }

    public async Task<CategoryDetails> CreateCategoryAsync(CreateCategoryCommand command, CancellationToken cancellationToken)
    {
        var slug = new Slug(command.Slug);
        if (await categories.FindBySlugAsync(slug, cancellationToken) is not null)
            throw new ConflictException("Категория с таким адресом уже существует.");

        CategoryId? parentId = command.ParentId is null ? null : CategoryId.From(command.ParentId.Value);
        var ancestors = parentId is null
            ? []
            : await AncestorsOfParentAsync(parentId.Value, cancellationToken);

        var category = Category.Create(command.Name, slug, parentId, ancestors);
        await categories.AddAsync(category, cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return ToDetails(category);
    }

    private async Task<IReadOnlyList<CategoryId>> AncestorsOfParentAsync(CategoryId parentId, CancellationToken cancellationToken)
    {
        if (await categories.FindAsync(parentId, cancellationToken) is null)
            throw new NotFoundException("Родительская категория не найдена.");

        return await categories.AncestorIdsAsync(parentId, cancellationToken);
    }

    private static CategoryDetails ToDetails(Category category) =>
        new(category.Id.Value, category.Name, category.Slug.Value, category.ParentId?.Value);
}

public static class ProductMapper
{
    public static ProductDetails ToDetails(Product product) => new(
        product.Id.Value,
        product.Name,
        product.ShortDescription,
        product.Description,
        product.Price.Amount,
        product.OldPrice?.Amount,
        product.DiscountPercent,
        product.IsNew,
        Genders.Format(product.Gender),
        Seasons.Format(product.Season),
        product.Color,
        product.CategoryId.Value,
        product.Styles.Select(style => style.StyleId.Value).ToArray(),
        product.Images.OrderBy(image => image.SortOrder).Select(image => new ImageDetails(image.Url.Value, image.SortOrder)).ToArray(),
        product.Variants.Select(variant => new SizeDetails(variant.Size.Value, variant.Stock.Value)).ToArray(),
        product.Characteristics.Select(item => new CharacteristicDetails(item.Name, item.Value)).ToArray(),
        product.CreatedAt);
}
