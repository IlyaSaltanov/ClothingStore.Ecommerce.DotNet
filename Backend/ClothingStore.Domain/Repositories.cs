using ClothingStore.Domain.Catalog;
using ClothingStore.Domain.Common;
using ClothingStore.Domain.Identity;
using ClothingStore.Domain.Reviews;
using ClothingStore.Domain.Sales;
using ClothingStore.Domain.ValueObjects;

namespace ClothingStore.Domain;

public interface IUnitOfWork
{
    Task SaveChangesAsync(CancellationToken cancellationToken);
}

public interface IProductRepository
{
    Task<Product?> FindAsync(ProductId id, CancellationToken cancellationToken);
    Task AddAsync(Product product, CancellationToken cancellationToken);
    Task<IReadOnlyList<Product>> ListAsync(CancellationToken cancellationToken);
}

public interface ICategoryRepository
{
    Task<Category?> FindAsync(CategoryId id, CancellationToken cancellationToken);
    Task<Category?> FindBySlugAsync(Slug slug, CancellationToken cancellationToken);
    Task AddAsync(Category category, CancellationToken cancellationToken);
    Task<IReadOnlyList<Category>> ListAsync(CancellationToken cancellationToken);
    Task<IReadOnlyList<CategoryId>> AncestorIdsAsync(CategoryId id, CancellationToken cancellationToken);
}

public interface IStyleRepository
{
    Task<Style?> FindAsync(StyleId id, CancellationToken cancellationToken);
    Task<Style?> FindBySlugAsync(Slug slug, CancellationToken cancellationToken);
    Task AddAsync(Style style, CancellationToken cancellationToken);
    Task<IReadOnlyList<Style>> ListAsync(CancellationToken cancellationToken);
}

public interface ICustomerRepository
{
    Task<Customer?> FindAsync(CustomerId id, CancellationToken cancellationToken);
    Task<Customer?> FindByEmailAsync(EmailAddress email, CancellationToken cancellationToken);
    Task AddAsync(Customer customer, CancellationToken cancellationToken);
}

public interface ICartRepository
{
    Task<Cart?> FindByCustomerAsync(CustomerId customerId, CancellationToken cancellationToken);
    Task AddAsync(Cart cart, CancellationToken cancellationToken);
}

public interface IOrderRepository
{
    Task<Order?> FindAsync(OrderId id, CancellationToken cancellationToken);
    Task AddAsync(Order order, CancellationToken cancellationToken);
    Task<IReadOnlyList<Order>> ListByCustomerAsync(CustomerId customerId, CancellationToken cancellationToken);
    Task<bool> HasPaidProductAsync(CustomerId customerId, ProductId productId, CancellationToken cancellationToken);
}

public interface IPaymentRepository
{
    Task<Payment?> FindAsync(PaymentId id, CancellationToken cancellationToken);
    Task<Payment?> FindByOrderAsync(OrderId orderId, CancellationToken cancellationToken);
    Task AddAsync(Payment payment, CancellationToken cancellationToken);
}

public interface IReviewRepository
{
    Task AddAsync(Review review, CancellationToken cancellationToken);
    Task<Review?> FindByCustomerAndProductAsync(CustomerId customerId, ProductId productId, CancellationToken cancellationToken);
    Task<IReadOnlyList<Review>> ListByProductAsync(ProductId productId, CancellationToken cancellationToken);
}
