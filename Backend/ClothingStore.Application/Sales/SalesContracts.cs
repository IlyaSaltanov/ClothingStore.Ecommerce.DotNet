namespace ClothingStore.Application.Sales;

public sealed record AddCartItemCommand(Guid ProductId, string Size, int Quantity);
public sealed record ChangeCartItemCommand(Guid ProductId, string Size, int Quantity);
public sealed record CheckoutCommand(Guid CustomerId, string Address, string Method);
public sealed record CompletePaymentCommand(string TransactionId);

public sealed record CartItemDetails(Guid ProductId, string Size, int Quantity);
public sealed record CartDetails(Guid CustomerId, IReadOnlyList<CartItemDetails> Items);
public sealed record OrderLineDetails(Guid ProductId, string Name, string Size, int Quantity, decimal UnitPrice, decimal LineTotal);
public sealed record OrderDetails(
    Guid Id,
    Guid CustomerId,
    string Status,
    string Address,
    decimal Total,
    DateTimeOffset CreatedAt,
    DateTimeOffset? PaidAt,
    IReadOnlyList<OrderLineDetails> Lines);
public sealed record CheckoutDetails(OrderDetails Order, Guid PaymentId, string PaymentStatus);
