namespace ClothingStore.Domain.Common;

public readonly record struct ProductId(Guid Value)
{
    public static ProductId New() => new(Guid.NewGuid());
    public static ProductId From(Guid value) => value == Guid.Empty
        ? throw new DomainException("Идентификатор товара пуст.")
        : new(value);
}

public readonly record struct CategoryId(Guid Value)
{
    public static CategoryId New() => new(Guid.NewGuid());
    public static CategoryId From(Guid value) => value == Guid.Empty
        ? throw new DomainException("Идентификатор категории пуст.")
        : new(value);
}

public readonly record struct StyleId(Guid Value)
{
    public static StyleId New() => new(Guid.NewGuid());
    public static StyleId From(Guid value) => value == Guid.Empty
        ? throw new DomainException("Идентификатор стиля пуст.")
        : new(value);
}

public readonly record struct CustomerId(Guid Value)
{
    public static CustomerId New() => new(Guid.NewGuid());
    public static CustomerId From(Guid value) => value == Guid.Empty
        ? throw new DomainException("Идентификатор покупателя пуст.")
        : new(value);
}

public readonly record struct CartId(Guid Value)
{
    public static CartId New() => new(Guid.NewGuid());
}

public readonly record struct OrderId(Guid Value)
{
    public static OrderId New() => new(Guid.NewGuid());
    public static OrderId From(Guid value) => value == Guid.Empty
        ? throw new DomainException("Идентификатор заказа пуст.")
        : new(value);
}

public readonly record struct PaymentId(Guid Value)
{
    public static PaymentId New() => new(Guid.NewGuid());
    public static PaymentId From(Guid value) => value == Guid.Empty
        ? throw new DomainException("Идентификатор оплаты пуст.")
        : new(value);
}

public readonly record struct ReviewId(Guid Value)
{
    public static ReviewId New() => new(Guid.NewGuid());
}
