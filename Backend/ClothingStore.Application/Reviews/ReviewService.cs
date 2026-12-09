using ClothingStore.Domain;
using ClothingStore.Domain.Common;
using ClothingStore.Domain.Reviews;

namespace ClothingStore.Application.Reviews;

public sealed record WriteReviewCommand(Guid CustomerId, Guid ProductId, short Rating, string? Comment);
public sealed record ReviewDetails(Guid Id, Guid CustomerId, Guid ProductId, short Rating, string? Comment, DateTimeOffset CreatedAt);

public sealed class ReviewService(
    IReviewRepository reviews,
    IOrderRepository orders,
    IProductRepository products,
    ICustomerRepository customers,
    IUnitOfWork unitOfWork)
{
    public async Task<ReviewDetails> WriteAsync(WriteReviewCommand command, CancellationToken cancellationToken)
    {
        var customerId = CustomerId.From(command.CustomerId);
        var productId = ProductId.From(command.ProductId);
        if (await customers.FindAsync(customerId, cancellationToken) is null)
            throw new NotFoundException("Покупатель не найден.");
        if (await products.FindAsync(productId, cancellationToken) is null)
            throw new NotFoundException("Товар не найден.");
        if (await reviews.FindByCustomerAndProductAsync(customerId, productId, cancellationToken) is not null)
            throw new ConflictException("Вы уже оставили отзыв на этот товар.");

        var purchased = await orders.HasPaidProductAsync(customerId, productId, cancellationToken);
        var review = Review.Write(customerId, productId, command.Rating, command.Comment, purchased);
        await reviews.AddAsync(review, cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return ToDetails(review);
    }

    public async Task<IReadOnlyList<ReviewDetails>> ListByProductAsync(Guid productId, CancellationToken cancellationToken)
    {
        var items = await reviews.ListByProductAsync(ProductId.From(productId), cancellationToken);
        return items.Select(ToDetails).ToArray();
    }

    private static ReviewDetails ToDetails(Review review) =>
        new(review.Id.Value, review.CustomerId.Value, review.ProductId.Value, review.Rating.Value, review.Comment, review.CreatedAt);
}
