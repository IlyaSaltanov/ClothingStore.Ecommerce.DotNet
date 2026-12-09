using ClothingStore.Domain.Common;
using ClothingStore.Domain.ValueObjects;

namespace ClothingStore.Domain.Reviews;

public sealed class Review : AggregateRoot<ReviewId>
{
    private Review()
    {
        Rating = default;
    }

    public CustomerId CustomerId { get; private set; }
    public ProductId ProductId { get; private set; }
    public Rating Rating { get; private set; }
    public string? Comment { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }

    public static Review Write(CustomerId customerId, ProductId productId, short rating, string? comment, bool customerPaidForProduct)
    {
        if (!customerPaidForProduct)
            throw new DomainException("Отзыв может оставить только покупатель этого товара.");

        string? text = string.IsNullOrWhiteSpace(comment) ? null : comment.Trim();
        if (text is { Length: > 2000 })
            throw new DomainException("Комментарий длиннее 2000 символов.");

        return new Review
        {
            Id = ReviewId.New(),
            CustomerId = customerId,
            ProductId = productId,
            Rating = new Rating(rating),
            Comment = text,
            CreatedAt = DateTimeOffset.UtcNow
        };
    }
}
