using System.Security.Cryptography;
using System.Text;
using ClothingStore.Application.Identity;

namespace ClothingStore.Infrastructure;

public sealed class RefreshTokenCodec : IRefreshTokenCodec
{
    public string Generate() => Convert.ToBase64String(RandomNumberGenerator.GetBytes(32))
        .TrimEnd('=').Replace('+', '-').Replace('/', '_');
    public string Hash(string raw) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(raw)));
}
