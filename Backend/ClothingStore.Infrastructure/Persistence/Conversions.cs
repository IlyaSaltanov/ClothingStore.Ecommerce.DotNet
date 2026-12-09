using ClothingStore.Domain.Catalog;
using ClothingStore.Domain.Common;
using ClothingStore.Domain.Identity;
using ClothingStore.Domain.Reviews;
using ClothingStore.Domain.Sales;
using ClothingStore.Domain.ValueObjects;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace ClothingStore.Infrastructure.Persistence;

internal static class Conversions
{
    public static ValueConverter<ProductId, Guid> ProductId { get; } = new(id => id.Value, value => new ProductId(value));
    public static ValueConverter<CategoryId, Guid> CategoryId { get; } = new(id => id.Value, value => new CategoryId(value));
    public static ValueConverter<CategoryId?, Guid?> NullableCategoryId { get; } = new(
        id => id.HasValue ? id.Value.Value : null,
        value => value.HasValue ? new CategoryId(value.Value) : null);
    public static ValueConverter<StyleId, Guid> StyleId { get; } = new(id => id.Value, value => new StyleId(value));
    public static ValueConverter<CustomerId, Guid> CustomerId { get; } = new(id => id.Value, value => new CustomerId(value));
    public static ValueConverter<CartId, Guid> CartId { get; } = new(id => id.Value, value => new CartId(value));
    public static ValueConverter<OrderId, Guid> OrderId { get; } = new(id => id.Value, value => new OrderId(value));
    public static ValueConverter<PaymentId, Guid> PaymentId { get; } = new(id => id.Value, value => new PaymentId(value));
    public static ValueConverter<ReviewId, Guid> ReviewId { get; } = new(id => id.Value, value => new ReviewId(value));
    public static ValueConverter<Money, decimal> Money { get; } = new(money => money.Amount, amount => new Money(amount));
    public static ValueConverter<Money?, decimal?> NullableMoney { get; } = new(
        money => money.HasValue ? money.Value.Amount : null,
        amount => amount.HasValue ? new Money(amount.Value) : null);
    public static ValueConverter<Slug, string> Slug { get; } = new(slug => slug.Value, value => new Slug(value));
    public static ValueConverter<SizeLabel, string> Size { get; } = new(size => size.Value, value => new SizeLabel(value));
    public static ValueConverter<StockQuantity, int> Stock { get; } = new(stock => stock.Value, value => new StockQuantity(value));
    public static ValueConverter<ImageUrl, string> ImageUrl { get; } = new(url => url.Value, value => new ImageUrl(value));
    public static ValueConverter<EmailAddress, string> Email { get; } = new(email => email.Value, value => new EmailAddress(value));
    public static ValueConverter<Rating, short> Rating { get; } = new(rating => rating.Value, value => new Rating(value));
    public static ValueConverter<PostalAddress, string> Address { get; } = new(address => address.Line, value => new PostalAddress(value));
    public static ValueConverter<PostalAddress?, string?> NullableAddress { get; } = new(
        address => address.HasValue ? address.Value.Line : null,
        value => value == null ? null : new PostalAddress(value));
}
