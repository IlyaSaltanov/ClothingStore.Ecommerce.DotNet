namespace ClothingStore.Api.Auth;

public sealed class AuthOptions
{
    public string Issuer { get; set; } = "ClothingStore";
    public string Audience { get; set; } = "ClothingStore.Frontend";
    public string SigningKeyBase64 { get; set; } = "";
    public int AccessMinutes { get; set; } = 15;
    public int RefreshDays { get; set; } = 30;
    public bool CookieSecure { get; set; } = true;
    public string[] AllowedOrigins { get; set; } = [];

    public static bool ValidKey(AuthOptions options)
    {
        try { return Convert.FromBase64String(options.SigningKeyBase64).Length >= 32; }
        catch (FormatException) { return false; }
    }
}
