using ClothingStore.Domain.Common;

namespace ClothingStore.Domain.ValueObjects;

public readonly record struct StockQuantity
{
    public int Value { get; }

    public StockQuantity(int value)
    {
        if (value < 0)
            throw new DomainException("Остаток не бывает отрицательным.");

        Value = value;
    }

    public StockQuantity Decrease(int quantity)
    {
        if (quantity <= 0)
            throw new DomainException("Количество должно быть больше нуля.");

        return new StockQuantity(Value - quantity);
    }

    public StockQuantity Increase(int quantity)
    {
        if (quantity <= 0)
            throw new DomainException("Количество должно быть больше нуля.");

        return new StockQuantity(Value + quantity);
    }
}
