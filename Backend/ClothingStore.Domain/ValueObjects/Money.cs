using ClothingStore.Domain.Common;

namespace ClothingStore.Domain.ValueObjects;

public readonly record struct Money
{
    public decimal Amount { get; }

    public Money(decimal amount)
    {
        if (amount < 0)
            throw new DomainException("Сумма не бывает отрицательной.");

        if (decimal.Round(amount, 2, MidpointRounding.AwayFromZero) != amount)
            throw new DomainException("Сумма задаётся с точностью до копейки.");

        Amount = amount;
    }

    public bool IsZero => Amount == 0;

    public Money Add(Money other) => new(Amount + other.Amount);

    public Money Multiply(int quantity)
    {
        if (quantity <= 0)
            throw new DomainException("Количество должно быть больше нуля.");

        return new(decimal.Round(Amount * quantity, 2, MidpointRounding.AwayFromZero));
    }
}
