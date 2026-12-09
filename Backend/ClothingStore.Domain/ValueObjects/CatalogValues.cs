using ClothingStore.Domain.Common;

namespace ClothingStore.Domain.ValueObjects;

public readonly record struct ImageUrl
{
    public string Value { get; }

    public ImageUrl(string value)
    {
        var trimmed = value?.Trim() ?? "";
        if (!Uri.TryCreate(trimmed, UriKind.Absolute, out var uri) || uri.Scheme is not ("http" or "https"))
            throw new DomainException("Укажите полный URL фотографии (http или https).");

        Value = trimmed;
    }

    public override string ToString() => Value;
}

public readonly record struct EmailAddress
{
    public string Value { get; }

    public EmailAddress(string value)
    {
        var trimmed = value?.Trim() ?? "";
        var at = trimmed.IndexOf('@');
        var domain = at > 0 ? trimmed[(at + 1)..] : "";
        if (at <= 0 || at != trimmed.LastIndexOf('@') || !domain.Contains('.') || trimmed.Contains(' '))
            throw new DomainException("Укажите электронную почту.");

        Value = trimmed.ToLowerInvariant();
    }

    public override string ToString() => Value;
}

public readonly record struct Rating
{
    public short Value { get; }

    public Rating(short value)
    {
        if (value is < 1 or > 5)
            throw new DomainException("Оценка ставится от 1 до 5.");

        Value = value;
    }
}

public readonly record struct PostalAddress
{
    public string Line { get; }

    public PostalAddress(string line)
    {
        Line = TextRule.Required(line, "Укажите адрес доставки.", 500);
    }

    public override string ToString() => Line;
}
