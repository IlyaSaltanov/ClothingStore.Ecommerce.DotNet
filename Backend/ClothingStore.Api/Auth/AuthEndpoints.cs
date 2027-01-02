using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using ClothingStore.Application;
using ClothingStore.Application.Identity;
using Microsoft.Extensions.Options;

namespace ClothingStore.Api.Auth;

public sealed record RegisterAuthRequest(string Email, string Password, string? Name);
public sealed record AuthError(string Message);

public static class AuthEndpoints
{
    private const string CookieName = "refreshToken";
    private const string CookiePath = "/api/auth";

    public static void MapCustomerAuth(this WebApplication app)
    {
        var auth = app.MapGroup("/api/auth").WithTags("Authentication")
            .AddEndpointFilter(async (context, next) =>
            {
                var options = context.HttpContext.RequestServices.GetRequiredService<IOptions<AuthOptions>>().Value;
                var origin = context.HttpContext.Request.Headers.Origin.ToString();
                if (!options.AllowedOrigins.Contains(origin, StringComparer.Ordinal))
                    return Results.Json(new AuthError("Источник запроса не разрешён."), statusCode: 403);
                context.HttpContext.Response.Headers.CacheControl = "no-store";
                return await next(context);
            });
        auth.MapPost("/register", Register).WithName("AuthRegister")
            .Produces<CurrentCustomerResponse>(201).Produces<AuthError>(400).Produces<AuthError>(409).Produces<AuthError>(403);
        auth.MapPost("/login", Login).WithName("AuthLogin")
            .Produces<AccessTokenResponse>().Produces<AuthError>(400).Produces<AuthError>(401).Produces<AuthError>(403);
        auth.MapPost("/refresh", Refresh).WithName("AuthRefresh")
            .Produces<AccessTokenResponse>().Produces<AuthError>(401).Produces<AuthError>(403);
        auth.MapPost("/logout", Logout).WithName("AuthLogout")
            .Produces(204).Produces<AuthError>(403);
        app.MapGet("/api/users/me", Me).WithName("CurrentUser").WithTags("Users")
            .RequireAuthorization().Produces<CurrentCustomerResponse>().Produces<AuthError>(401);
    }

    private static async Task<IResult> Register(RegisterAuthRequest request, CustomerService customers, CancellationToken ct)
    {
        if (!ValidEmail(request.Email) || request.Password is null || request.Password.Length > 128 ||
            request.Name?.Trim().Length > 200)
            return Results.BadRequest(new AuthError("Проверьте email, пароль и имя."));
        var customer = await customers.RegisterAsync(
            new RegisterCustomerCommand(request.Name, request.Email, request.Password, null), ct);
        return Results.Json(new CurrentCustomerResponse(customer.Id, customer.Email, customer.Name, customer.Role), statusCode: 201);
    }

    private static async Task<IResult> Login(LoginCustomerCommand request, AuthService auth,
        HttpContext context, IOptions<AuthOptions> options, CancellationToken ct)
    {
        if (!ValidEmail(request.Email) || string.IsNullOrEmpty(request.Password) || request.Password.Length > 128)
            return Results.BadRequest(new AuthError("Проверьте email и пароль."));
        return Issue(await auth.LoginAsync(request, ct), context, options.Value);
    }

    private static async Task<IResult> Refresh(AuthService auth, HttpContext context,
        IOptions<AuthOptions> options, CancellationToken ct) =>
        Issue(await auth.RefreshAsync(context.Request.Cookies[CookieName], ct), context, options.Value);

    private static async Task<IResult> Logout(AuthService auth, HttpContext context,
        IOptions<AuthOptions> options, CancellationToken ct)
    {
        await auth.LogoutAsync(context.Request.Cookies[CookieName], ct);
        context.Response.Cookies.Delete(CookieName, Cookie(options.Value));
        return Results.NoContent();
    }

    private static async Task<IResult> Me(ClaimsPrincipal principal, CustomerService customers,
        HttpContext context, CancellationToken ct)
    {
        context.Response.Headers.CacheControl = "no-store";
        if (!Guid.TryParse(principal.FindFirst("sub")?.Value, out var id) || id == Guid.Empty)
            return Results.Json(new AuthError("Требуется авторизация."), statusCode: 401);
        try
        {
            var customer = await customers.GetAsync(id, ct);
            return Results.Ok(new CurrentCustomerResponse(customer.Id, customer.Email, customer.Name, customer.Role));
        }
        catch (NotFoundException)
        { return Results.Json(new AuthError("Требуется авторизация."), statusCode: 401); }
    }

    private static bool ValidEmail(string? email) => !string.IsNullOrWhiteSpace(email) &&
        email.Trim().Length <= 200 && new EmailAddressAttribute().IsValid(email.Trim());

    private static IResult Issue(AuthResult result, HttpContext context, AuthOptions options)
    {
        var cookie = Cookie(options);
        cookie.Expires = result.ExpiresAt;
        context.Response.Cookies.Append(CookieName, result.RawRefresh, cookie);
        return Results.Ok(result.Access);
    }
    private static CookieOptions Cookie(AuthOptions options) => new()
    {
        HttpOnly = true, Secure = options.CookieSecure, SameSite = SameSiteMode.Lax,
        Path = CookiePath, IsEssential = true
    };
}
