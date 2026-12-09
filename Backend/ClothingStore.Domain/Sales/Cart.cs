using ClothingStore.Domain.Catalog;
using ClothingStore.Domain.Common;
using ClothingStore.Domain.ValueObjects;

namespace ClothingStore.Domain.Sales;

public enum OrderStatus
{
    Pending,
    Paid,
    Cancelled
}

public enum PaymentStatus
{
    Pending,
    Completed,
    Failed
}

public enum PaymentMethod
{
    Card,
    Cash
}

public static class PaymentMethods
{
    public static PaymentMethod Parse(string? value) => value?.Trim().ToLowerInvariant() switch
    {
        "card" => PaymentMethod.Card,
        "cash" => PaymentMethod.Cash,
        _ => throw new DomainException("Выберите способ оплаты: карта или наличные.")
    };

    public static string Format(PaymentMethod method) => method switch
    {
        PaymentMethod.Card => "card",
        PaymentMethod.Cash => "cash",
        _ => throw new DomainException("Выберите способ оплаты: карта или наличные.")
    };
}

public sealed class CartItem
{
    private CartItem()
    {
        Size = default;
    }

    internal CartItem(ProductId productId, SizeLabel size, int quantity)
    {
        Id = Guid.NewGuid();
        ProductId = productId;
        Size = size;
        SetQuantity(quantity);
    }

    public Guid Id { get; private set; }
    public CartId CartId { get; private set; }
    public ProductId ProductId { get; private set; }
    public SizeLabel Size { get; private set; }
    public int Quantity { get; private set; }

    internal void SetQuantity(int quantity)
    {
        if (quantity <= 0)
            throw new DomainException("Количество должно быть больше нуля.");

        Quantity = quantity;
    }
}

public sealed class Cart : AggregateRoot<CartId>
{
    private readonly List<CartItem> _items = [];

    private Cart() { }

    public CustomerId CustomerId { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }
    public IReadOnlyCollection<CartItem> Items => _items;

    public static Cart Open(CustomerId customerId) => new()
    {
        Id = CartId.New(),
        CustomerId = customerId,
        UpdatedAt = DateTimeOffset.UtcNow
    };

    public void AddItem(ProductId productId, SizeLabel size, int quantity, int available)
    {
        if (quantity <= 0)
            throw new DomainException("Количество должно быть больше нуля.");
        if (available < 0)
            throw new DomainException("Остаток не бывает отрицательным.");

        var existing = Find(productId, size);
        var next = (existing?.Quantity ?? 0) + quantity;
        EnsureAvailable(next, available);
        if (existing is null)
            _items.Add(new CartItem(productId, size, quantity));
        else
            existing.SetQuantity(next);

        Touch();
    }

    public void ChangeQuantity(ProductId productId, SizeLabel size, int quantity, int available)
    {
        var item = Find(productId, size) ?? throw new DomainException("Этого размера нет в корзине.");
        if (quantity == 0)
        {
            _items.Remove(item);
            Touch();
            return;
        }

        if (quantity < 0)
            throw new DomainException("Количество должно быть больше нуля.");

        EnsureAvailable(quantity, available);
        item.SetQuantity(quantity);
        Touch();
    }

    public void RemoveItem(ProductId productId, SizeLabel size)
    {
        var item = Find(productId, size) ?? throw new DomainException("Этого размера нет в корзине.");
        _items.Remove(item);
        Touch();
    }

    public void Clear()
    {
        _items.Clear();
        Touch();
    }

    private CartItem? Find(ProductId productId, SizeLabel size) =>
        _items.FirstOrDefault(item => item.ProductId == productId
            && string.Equals(item.Size.Value, size.Value, StringComparison.OrdinalIgnoreCase));

    private static void EnsureAvailable(int quantity, int available)
    {
        if (quantity > available)
            throw new DomainException("На складе меньше, чем вы добавляете в корзину.");
    }

    private void Touch() => UpdatedAt = DateTimeOffset.UtcNow;
}
