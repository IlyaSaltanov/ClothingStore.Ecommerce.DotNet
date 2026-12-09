using ClothingStore.Domain;
using ClothingStore.Domain.Catalog;
using ClothingStore.Domain.Common;
using ClothingStore.Domain.Identity;
using ClothingStore.Domain.Reviews;
using ClothingStore.Domain.Sales;
using ClothingStore.Domain.ValueObjects;
using Microsoft.EntityFrameworkCore;

namespace ClothingStore.Infrastructure.Persistence;

public sealed class ProductRepository(ApplicationDbContext db) : IProductRepository
{
    private IQueryable<Product> Detailed => db.Products
        .Include(product => product.Variants)
        .Include(product => product.Images)
        .Include(product => product.Characteristics)
        .Include(product => product.Styles);

    public Task<Product?> FindAsync(ProductId id, CancellationToken cancellationToken) =>
        Detailed.FirstOrDefaultAsync(product => product.Id == id, cancellationToken);

    public Task AddAsync(Product product, CancellationToken cancellationToken) =>
        db.Products.AddAsync(product, cancellationToken).AsTask();

    public async Task<IReadOnlyList<Product>> ListAsync(CancellationToken cancellationToken) =>
        await Detailed.AsNoTracking().OrderByDescending(product => product.CreatedAt).ToListAsync(cancellationToken);
}

public sealed class CategoryRepository(ApplicationDbContext db) : ICategoryRepository
{
    public Task<Category?> FindAsync(CategoryId id, CancellationToken cancellationToken) =>
        db.Categories.FirstOrDefaultAsync(category => category.Id == id, cancellationToken);

    public Task<Category?> FindBySlugAsync(Slug slug, CancellationToken cancellationToken) =>
        db.Categories.FirstOrDefaultAsync(category => category.Slug == slug, cancellationToken);

    public Task AddAsync(Category category, CancellationToken cancellationToken) =>
        db.Categories.AddAsync(category, cancellationToken).AsTask();

    public async Task<IReadOnlyList<Category>> ListAsync(CancellationToken cancellationToken) =>
        await db.Categories.AsNoTracking().OrderBy(category => category.Name).ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<CategoryId>> AncestorIdsAsync(CategoryId id, CancellationToken cancellationToken)
    {
        var rows = await db.Categories.AsNoTracking()
            .Select(category => new { category.Id, category.ParentId })
            .ToListAsync(cancellationToken);
        var parents = rows.ToDictionary(row => row.Id, row => row.ParentId);
        if (!parents.ContainsKey(id))
            return [];

        var ancestors = new List<CategoryId>();
        var seen = new HashSet<CategoryId>();
        var cursor = parents[id];
        while (cursor is CategoryId parent && seen.Add(parent))
        {
            ancestors.Add(parent);
            cursor = parents.TryGetValue(parent, out var next) ? next : null;
        }

        return ancestors;
    }
}

public sealed class StyleRepository(ApplicationDbContext db) : IStyleRepository
{
    public Task<Style?> FindAsync(StyleId id, CancellationToken cancellationToken) =>
        db.Styles.FirstOrDefaultAsync(style => style.Id == id, cancellationToken);

    public Task<Style?> FindBySlugAsync(Slug slug, CancellationToken cancellationToken) =>
        db.Styles.FirstOrDefaultAsync(style => style.Slug == slug, cancellationToken);

    public Task AddAsync(Style style, CancellationToken cancellationToken) =>
        db.Styles.AddAsync(style, cancellationToken).AsTask();

    public async Task<IReadOnlyList<Style>> ListAsync(CancellationToken cancellationToken) =>
        await db.Styles.AsNoTracking().OrderBy(style => style.Name).ToListAsync(cancellationToken);
}

public sealed class CustomerRepository(ApplicationDbContext db) : ICustomerRepository
{
    public Task<Customer?> FindAsync(CustomerId id, CancellationToken cancellationToken) =>
        db.Customers.FirstOrDefaultAsync(customer => customer.Id == id, cancellationToken);

    public Task<Customer?> FindByEmailAsync(EmailAddress email, CancellationToken cancellationToken) =>
        db.Customers.FirstOrDefaultAsync(customer => customer.Email == email, cancellationToken);

    public Task AddAsync(Customer customer, CancellationToken cancellationToken) =>
        db.Customers.AddAsync(customer, cancellationToken).AsTask();
}

public sealed class CartRepository(ApplicationDbContext db) : ICartRepository
{
    public Task<Cart?> FindByCustomerAsync(CustomerId customerId, CancellationToken cancellationToken) =>
        db.Carts.Include(cart => cart.Items).FirstOrDefaultAsync(cart => cart.CustomerId == customerId, cancellationToken);

    public Task AddAsync(Cart cart, CancellationToken cancellationToken) =>
        db.Carts.AddAsync(cart, cancellationToken).AsTask();
}

public sealed class OrderRepository(ApplicationDbContext db) : IOrderRepository
{
    private IQueryable<Order> Detailed => db.Orders.Include(order => order.Lines);

    public Task<Order?> FindAsync(OrderId id, CancellationToken cancellationToken) =>
        Detailed.FirstOrDefaultAsync(order => order.Id == id, cancellationToken);

    public Task AddAsync(Order order, CancellationToken cancellationToken) =>
        db.Orders.AddAsync(order, cancellationToken).AsTask();

    public async Task<IReadOnlyList<Order>> ListByCustomerAsync(CustomerId customerId, CancellationToken cancellationToken) =>
        await Detailed.AsNoTracking()
            .Where(order => order.CustomerId == customerId)
            .OrderByDescending(order => order.CreatedAt)
            .ToListAsync(cancellationToken);

    public Task<bool> HasPaidProductAsync(CustomerId customerId, ProductId productId, CancellationToken cancellationToken) =>
        db.Orders.AsNoTracking().AnyAsync(
            order => order.CustomerId == customerId
                && order.Status == OrderStatus.Paid
                && order.Lines.Any(line => line.ProductId == productId),
            cancellationToken);
}

public sealed class PaymentRepository(ApplicationDbContext db) : IPaymentRepository
{
    public Task<Payment?> FindAsync(PaymentId id, CancellationToken cancellationToken) =>
        db.Payments.FirstOrDefaultAsync(payment => payment.Id == id, cancellationToken);

    public Task<Payment?> FindByOrderAsync(OrderId orderId, CancellationToken cancellationToken) =>
        db.Payments.FirstOrDefaultAsync(payment => payment.OrderId == orderId, cancellationToken);

    public Task AddAsync(Payment payment, CancellationToken cancellationToken) =>
        db.Payments.AddAsync(payment, cancellationToken).AsTask();
}

public sealed class ReviewRepository(ApplicationDbContext db) : IReviewRepository
{
    public Task AddAsync(Review review, CancellationToken cancellationToken) =>
        db.Reviews.AddAsync(review, cancellationToken).AsTask();

    public Task<Review?> FindByCustomerAndProductAsync(CustomerId customerId, ProductId productId, CancellationToken cancellationToken) =>
        db.Reviews.FirstOrDefaultAsync(review => review.CustomerId == customerId && review.ProductId == productId, cancellationToken);

    public async Task<IReadOnlyList<Review>> ListByProductAsync(ProductId productId, CancellationToken cancellationToken) =>
        await db.Reviews.AsNoTracking()
            .Where(review => review.ProductId == productId)
            .OrderByDescending(review => review.CreatedAt)
            .ToListAsync(cancellationToken);
}

public sealed class UnitOfWork(ApplicationDbContext db) : IUnitOfWork
{
    public async Task SaveChangesAsync(CancellationToken cancellationToken)
    {
        await db.SaveChangesAsync(cancellationToken);
        foreach (var entry in db.ChangeTracker.Entries())
        {
            if (entry.Entity is IHasDomainEvents aggregate)
                aggregate.ClearDomainEvents();
        }
    }
}
