using ClothingStore.Application.Identity;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;
using Swashbuckle.AspNetCore.SwaggerGen;

namespace ClothingStore.Api.Auth;

public static class AuthSetup
{
    public static void AddCustomerAuth(this WebApplicationBuilder builder)
    {
        builder.Services.AddOptions<AuthOptions>().BindConfiguration("Auth")
            .Validate(AuthOptions.ValidKey, "Set Auth:SigningKeyBase64 to Base64 of 32+ random bytes.")
            .Validate(x => x.AccessMinutes is > 0 and <= 60 && x.RefreshDays is > 0 and <= 90,
                "Invalid token lifetimes.")
            .Validate(x => x.AllowedOrigins.Length > 0 && x.AllowedOrigins.All(origin =>
                Uri.TryCreate(origin, UriKind.Absolute, out var uri) &&
                uri.Scheme is "https" or "http" && origin == uri.GetLeftPart(UriPartial.Authority)),
                "Set exact allowed origins without trailing slash.")
            .Validate(x => builder.Environment.IsDevelopment() || x.CookieSecure,
                "Secure cookies required outside Development.").ValidateOnStart();
        builder.Services.AddSingleton(TimeProvider.System);
        builder.Services.AddScoped<IAccessTokenIssuer, JwtTokenIssuer>();
        builder.Services.AddSingleton(provider => new SessionPolicy(TimeSpan.FromDays(
            provider.GetRequiredService<IOptions<AuthOptions>>().Value.RefreshDays)));
        builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();
        builder.Services.AddAuthorization(options =>
        {
            options.AddPolicy("Admin", policy => policy.RequireRole("admin"));
        });
        builder.Services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
            .Configure<IOptions<AuthOptions>>((jwt, auth) =>
            {
                jwt.MapInboundClaims = false;
                jwt.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true, ValidIssuer = auth.Value.Issuer,
                    ValidateAudience = true, ValidAudience = auth.Value.Audience,
                    ValidateLifetime = true, RequireExpirationTime = true,
                    ValidateIssuerSigningKey = true,
                    RoleClaimType = "role",
                    NameClaimType = "sub",
                    IssuerSigningKey = new SymmetricSecurityKey(
                        Convert.FromBase64String(auth.Value.SigningKeyBase64)),
                    ValidAlgorithms = [SecurityAlgorithms.HmacSha256], ClockSkew = TimeSpan.Zero
                };
                jwt.Events = new JwtBearerEvents
                {
                    OnChallenge = async context =>
                    {
                        context.HandleResponse();
                        context.Response.StatusCode = 401;
                        context.Response.Headers.WWWAuthenticate = "Bearer";
                        context.Response.Headers.CacheControl = "no-store";
                        await context.Response.WriteAsJsonAsync(new AuthError("Требуется авторизация."));
                    }
                };
            });
        builder.Services.Configure<RouteHandlerOptions>(options => options.ThrowOnBadRequest = true);
        builder.Services.AddSwaggerGen(options =>
        {
            options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
                { Type = SecuritySchemeType.Http, Scheme = "bearer", BearerFormat = "JWT" });
            options.AddSecurityDefinition("RefreshCookie", new OpenApiSecurityScheme
                { Type = SecuritySchemeType.ApiKey, In = ParameterLocation.Cookie, Name = "refreshToken" });
            options.OperationFilter<AuthSwaggerFilter>();
        });
    }
}

public sealed class AuthSwaggerFilter : IOperationFilter
{
    public void Apply(OpenApiOperation operation, OperationFilterContext context)
    {
        var path = context.ApiDescription.RelativePath;
        var scheme = path == "api/users/me" ? "Bearer" : path == "api/auth/refresh" ? "RefreshCookie" : null;
        if (scheme is not null)
            operation.Security = [new OpenApiSecurityRequirement
                { [new OpenApiSecuritySchemeReference(scheme, context.Document)] = [] }];
        if (path?.StartsWith("api/auth/", StringComparison.Ordinal) == true)
            operation.Description = "Requires allowed Origin. Browser sets Origin automatically; " +
                "curl/Postman must set it explicitly. Login/refresh set HttpOnly refreshToken cookie " +
                "at Path=/api/auth. Logout expires the cookie.";
    }
}
