using ClothingStore.Domain.Common;

namespace ClothingStore.Domain.ValueObjects;

public readonly record struct SizeLabel
{
    public string Value { get; }

    public SizeLabel(string value)
    {
        Value = TextRule.Required(value, "Укажите размер.", 32);
    }

    public override string ToString() => Value;
}
