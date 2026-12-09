using ClothingStore.Domain.Common;

namespace ClothingStore.Domain.Catalog;

public enum Gender
{
    Male,
    Female,
    Unisex
}

public static class Genders
{
    public static Gender Parse(string? value) => value?.Trim().ToLowerInvariant() switch
    {
        "male" => Gender.Male,
        "female" => Gender.Female,
        "unisex" => Gender.Unisex,
        _ => throw new DomainException("Недопустимое значение пола.")
    };

    public static string Format(Gender gender) => gender switch
    {
        Gender.Male => "male",
        Gender.Female => "female",
        Gender.Unisex => "unisex",
        _ => throw new DomainException("Недопустимое значение пола.")
    };
}

public enum Season
{
    Winter,
    Demi,
    Summer
}

public static class Seasons
{
    public static Season Parse(string? value) => value?.Trim().ToLowerInvariant() switch
    {
        "winter" => Season.Winter,
        "demi" => Season.Demi,
        "summer" => Season.Summer,
        _ => throw new DomainException("Недопустимое значение сезона.")
    };

    public static string Format(Season season) => season switch
    {
        Season.Winter => "winter",
        Season.Demi => "demi",
        Season.Summer => "summer",
        _ => throw new DomainException("Недопустимое значение сезона.")
    };
}
