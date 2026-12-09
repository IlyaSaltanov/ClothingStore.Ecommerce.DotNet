using ClothingStore.Domain.Common;
using ClothingStore.Domain.ValueObjects;

namespace ClothingStore.Domain.Sales;

public sealed record OrderLineDraft(ProductId ProductId, SizeLabel Size, int Quantity, Money UnitPrice);

public sealed record OrderPlaced(OrderId OrderId) : IDomainEvent
{
    public DateTimeOffset OccurredAt { get; } = DateTimeOffset.UtcNow;
}

public sealed class OrderLine
{
    private OrderLine()
    {
        Size = default;
    }

    private OrderLine(ProductId productId, SizeLabel size, int quantity, Money unitPrice)
    {
        if (quantity <= 0)
            throw new DomainException("Количество должно быть больше нуля.");
        if (unitPrice.Amount <= 0)
            throw new DomainException("Цена в строке заказа должна быть больше нуля.");

        Id = Guid.NewGuid();
        ProductId = productId;
        Size = size;
        Quantity = quantity;
        UnitPrice = unitPrice;
    }

    public Guid Id { get; private set; }
    public OrderId OrderId { get; private set; }
    public ProductId ProductId { get; private set; }
    public SizeLabel Size { get; private set; }
    public int Quantity { get; private set; }
    public Money UnitPrice { get; private set; }
    public Money LineTotal => UnitPrice.Multiply(Quantity);

    internal static OrderLine From(OrderLineDraft draft) =>
        new(draft.ProductId, draft.Size, draft.Quantity, draft.UnitPrice);
}

public sealed class Order : AggregateRoot<OrderId>
{
    private readonly List<OrderLine> _lines = [];

    private Order()
    {
        Address = default;
    }

    public CustomerId CustomerId { get; private set; }
    public OrderStatus Status { get; private set; }
    public PostalAddress Address { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset? PaidAt { get; private set; }
    public IReadOnlyCollection<OrderLine> Lines => _lines;
    public Money Total => _lines.Aggregate(new Money(0m), (sum, line) => sum.Add(line.LineTotal));

    public static Order Place(CustomerId customerId, IReadOnlyCollection<OrderLineDraft> lines, PostalAddress address)
    {
        if (lines.Count == 0)
            throw new DomainException("В заказе нет товаров.");

        var order = new Order
        {
            Id = OrderId.New(),
            CustomerId = customerId,
            Address = address,
            Status = OrderStatus.Pending,
            CreatedAt = DateTimeOffset.UtcNow
        };

        foreach (var line in lines)
            order._lines.Add(OrderLine.From(line));

        order.Raise(new OrderPlaced(order.Id));
        return order;
    }

    public void MarkPaid(Money amount)
    {
        if (Status != OrderStatus.Pending)
            throw new DomainException("Оплатить можно только заказ, который ещё ожидает оплаты.");
        if (amount != Total)
            throw new DomainException("Сумма оплаты должна совпадать с итогом заказа.");

        Status = OrderStatus.Paid;
        PaidAt = DateTimeOffset.UtcNow;
    }

    public void Cancel()
    {
        if (Status != OrderStatus.Pending)
            throw new DomainException("Отменить можно только заказ, который ещё не оплачен.");

        Status = OrderStatus.Cancelled;
    }
}

public sealed record PaymentCompleted(PaymentId PaymentId, OrderId OrderId) : IDomainEvent
{
    public DateTimeOffset OccurredAt { get; } = DateTimeOffset.UtcNow;
}

public sealed class Payment : AggregateRoot<PaymentId>
{
    private Payment() { }

    public OrderId OrderId { get; private set; }
    public Money Amount { get; private set; }
    public PaymentMethod Method { get; private set; }
    public PaymentStatus Status { get; private set; }
    public string? TransactionId { get; private set; }
    public string? FailureReason { get; private set; }
    public DateTimeOffset RequestedAt { get; private set; }
    public DateTimeOffset? PaidAt { get; private set; }

    public static Payment Request(OrderId orderId, Money amount, PaymentMethod method)
    {
        if (amount.Amount <= 0)
            throw new DomainException("Сумма оплаты должна быть больше нуля.");

        return new Payment
        {
            Id = PaymentId.New(),
            OrderId = orderId,
            Amount = amount,
            Method = method,
            Status = PaymentStatus.Pending,
            RequestedAt = DateTimeOffset.UtcNow
        };
    }

    public void Complete(string transactionId)
    {
        if (Status != PaymentStatus.Pending)
            throw new DomainException("Оплату можно подтвердить только один раз.");

        TransactionId = TextRule.Required(transactionId, "Нужен номер транзакции.", 120);
        Status = PaymentStatus.Completed;
        PaidAt = DateTimeOffset.UtcNow;
        Raise(new PaymentCompleted(Id, OrderId));
    }

    public void Fail(string reason)
    {
        if (Status != PaymentStatus.Pending)
            throw new DomainException("Отклонить можно только ожидающую оплату.");

        FailureReason = TextRule.Required(reason, "Укажите причину отклонения оплаты.", 300);
        Status = PaymentStatus.Failed;
    }
}
