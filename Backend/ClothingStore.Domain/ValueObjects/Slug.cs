using System.Text.RegularExpressions;
using ClothingStore.Domain.Common;

namespace ClothingStore.Domain.ValueObjects;

public readonly partial record struct Slug
{
    public string Value { get; }

    public Slug(string value)
    {
        var normalized = value.Trim();
        if (!SlugPattern().IsMatch(normalized))
            throw new DomainException("Используйте строчные латинские буквы, цифры и дефис.");

        Value = normalized;
    }

    public override string ToString() => Value;

    [GeneratedRegex("^[a-z0-9]+(?:-[a-z0-9]+)*$", RegexOptions.CultureInvariant)]
    private static partial Regex SlugPattern();
}
