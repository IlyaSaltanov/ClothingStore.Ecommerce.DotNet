using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using ClothingStore.Application.Identity;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace ClothingStore.Api.Auth;

public sealed class JwtTokenIssuer(IOptions<AuthOptions> options, TimeProvider clock) : IAccessTokenIssuer
{
    public AccessTokenResponse Issue(Guid customerId, string role)
    {
        var config = options.Value;
        var now = clock.GetUtcNow();
        var key = new SymmetricSecurityKey(Convert.FromBase64String(config.SigningKeyBase64));
        var token = new JwtSecurityToken(config.Issuer, config.Audience,
            [
                new Claim("sub", customerId.ToString()),
                new Claim("jti", Guid.NewGuid().ToString()),
                new Claim("role", string.IsNullOrWhiteSpace(role) ? "customer" : role)
            ],
            now.UtcDateTime, now.AddMinutes(config.AccessMinutes).UtcDateTime,
            new SigningCredentials(key, SecurityAlgorithms.HmacSha256));
        return new(new JwtSecurityTokenHandler().WriteToken(token), "Bearer", config.AccessMinutes * 60);
    }
}
