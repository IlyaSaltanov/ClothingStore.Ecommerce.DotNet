namespace ClothingStore.Domain.Common;

public static class TextRule
{
    public static string Required(string? value, string message, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(value))
            throw new DomainException(message);

        var trimmed = value.Trim();
        if (trimmed.Length > maxLength)
            throw new DomainException(message);

        return trimmed;
    }
}
