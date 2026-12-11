using ClothingStore.Domain;
using ClothingStore.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace ClothingStore.Infrastructure;

public static class InfrastructureServices
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, string connectionString)
    {
        services.AddDbContext<ApplicationDbContext>(options => options.UseNpgsql(connectionString));
        services.AddScoped<IProductRepository, ProductRepository>();
        services.AddScoped<ICategoryRepository, CategoryRepository>();
        services.AddScoped<IStyleRepository, StyleRepository>();
        services.AddScoped<ICustomerRepository, CustomerRepository>();
        services.AddScoped<Application.Identity.ISessionStore, SessionStore>();
        services.AddSingleton<Application.Identity.IRefreshTokenCodec, RefreshTokenCodec>();
        services.AddScoped<ICartRepository, CartRepository>();
        services.AddScoped<IOrderRepository, OrderRepository>();
        services.AddScoped<IPaymentRepository, PaymentRepository>();
        services.AddScoped<IReviewRepository, ReviewRepository>();
        services.AddScoped<IUnitOfWork, UnitOfWork>();
        services.AddSingleton<Application.Identity.IPasswordHasher, Pbkdf2PasswordHasher>();
        return services;
    }
}
