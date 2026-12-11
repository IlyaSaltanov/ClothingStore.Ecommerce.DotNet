using ClothingStore.Application.Catalog;
using ClothingStore.Application.Identity;
using ClothingStore.Application.Reviews;
using ClothingStore.Application.Sales;
using Microsoft.Extensions.DependencyInjection;

namespace ClothingStore.Application;

public static class ApplicationServices
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddScoped<ProductService>();
        services.AddScoped<TaxonomyService>();
        services.AddScoped<CartService>();
        services.AddScoped<CheckoutService>();
        services.AddScoped<CustomerService>();
        services.AddScoped<AuthService>();
        services.AddScoped<ReviewService>();
        return services;
    }
}
