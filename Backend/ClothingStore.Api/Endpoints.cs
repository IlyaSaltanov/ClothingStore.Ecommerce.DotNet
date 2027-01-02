using ClothingStore.Domain;
using ClothingStore.Domain.Common;
using ClothingStore.Application.Catalog;
using ClothingStore.Application.Identity;
using ClothingStore.Application.Reviews;
using ClothingStore.Application.Sales;

namespace ClothingStore.Api;

public static class Endpoints
{
    public static void MapStoreEndpoints(this WebApplication app)
    {
        app.MapGet("/api/styles", async (TaxonomyService taxonomy, CancellationToken cancellationToken) =>
            Results.Ok(await taxonomy.ListStylesAsync(cancellationToken)));

        app.MapPost("/api/styles", async (CreateStyleCommand command, TaxonomyService taxonomy, CancellationToken cancellationToken) =>
        {
            var style = await taxonomy.CreateStyleAsync(command, cancellationToken);
            return Results.Created($"/api/styles/{style.Id}", style);
        }).RequireAuthorization("Admin");

        app.MapGet("/api/categories", async (TaxonomyService taxonomy, CancellationToken cancellationToken) =>
            Results.Ok(await taxonomy.ListCategoriesAsync(cancellationToken)));

        app.MapPost("/api/categories", async (CreateCategoryCommand command, TaxonomyService taxonomy, CancellationToken cancellationToken) =>
        {
            var category = await taxonomy.CreateCategoryAsync(command, cancellationToken);
            return Results.Created($"/api/categories/{category.Id}", category);
        }).RequireAuthorization("Admin");

        app.MapGet("/api/products", async (ProductService products, CancellationToken cancellationToken) =>
            Results.Ok(await products.ListAsync(cancellationToken)));

        app.MapGet("/api/products/{id:guid}", async (Guid id, ProductService products, CancellationToken cancellationToken) =>
            Results.Ok(await products.GetAsync(id, cancellationToken)));

        app.MapPost("/api/products", async (UpsertProductCommand command, ProductService products, CancellationToken cancellationToken) =>
        {
            var product = await products.CreateAsync(command, cancellationToken);
            return Results.Created($"/api/products/{product.Id}", product);
        }).RequireAuthorization("Admin");

        app.MapPut("/api/products/{id:guid}", async (Guid id, UpsertProductCommand command, ProductService products, CancellationToken cancellationToken) =>
            Results.Ok(await products.UpdateAsync(id, command, cancellationToken))).RequireAuthorization("Admin");

        app.MapPost("/api/customers", async (RegisterCustomerCommand command, CustomerService customers, CancellationToken cancellationToken) =>
        {
            var customer = await customers.RegisterAsync(command, cancellationToken);
            return Results.Created($"/api/customers/{customer.Id}", customer);
        });

        app.MapPost("/api/customers/login", async (LoginCustomerCommand command, CustomerService customers, CancellationToken cancellationToken) =>
            Results.Ok(await customers.LoginAsync(command, cancellationToken)));

        app.MapGet("/api/customers/{id:guid}", async (Guid id, CustomerService customers, CancellationToken cancellationToken) =>
            Results.Ok(await customers.GetAsync(id, cancellationToken)));

        var shopping = app.MapGroup("/api").RequireAuthorization()
            .AddEndpointFilter(VerifyCustomer);

        shopping.MapGet("/carts/{customerId:guid}", async (Guid customerId, CartService carts, CancellationToken cancellationToken) =>
            Results.Ok(await carts.GetAsync(customerId, cancellationToken)));

        shopping.MapPost("/carts/{customerId:guid}/items", async (Guid customerId, AddCartItemCommand command, CartService carts, CancellationToken cancellationToken) =>
            Results.Ok(await carts.AddItemAsync(customerId, command, cancellationToken)));

        shopping.MapPatch("/carts/{customerId:guid}/items", async (Guid customerId, ChangeCartItemCommand command, CartService carts, CancellationToken cancellationToken) =>
            Results.Ok(await carts.ChangeQuantityAsync(customerId, command, cancellationToken)));

        shopping.MapDelete("/carts/{customerId:guid}/items", async (Guid customerId, Guid productId, string size, CartService carts, CancellationToken cancellationToken) =>
            Results.Ok(await carts.RemoveItemAsync(customerId, productId, size, cancellationToken)));

        shopping.MapPost("/checkouts", async (CheckoutCommand command, CheckoutService checkout, CancellationToken cancellationToken) =>
        {
            var result = await checkout.CheckoutAsync(command, cancellationToken);
            return Results.Created($"/orders/{result.Order.Id}", result);
        });

        shopping.MapPost("/payments/{id:guid}/complete", async (Guid id, CompletePaymentCommand command, CheckoutService checkout, CancellationToken cancellationToken) =>
            Results.Ok(await checkout.PayAsync(id, command, cancellationToken)));

        shopping.MapPost("/orders/{id:guid}/cancel", async (Guid id, CheckoutService checkout, CancellationToken cancellationToken) =>
            Results.Ok(await checkout.CancelAsync(id, cancellationToken)));

        shopping.MapGet("/orders/{id:guid}", async (Guid id, CheckoutService checkout, CancellationToken cancellationToken) =>
            Results.Ok(await checkout.GetAsync(id, cancellationToken)));

        shopping.MapGet("/customers/{customerId:guid}/orders", async (Guid customerId, CheckoutService checkout, CancellationToken cancellationToken) =>
            Results.Ok(await checkout.ListByCustomerAsync(customerId, cancellationToken)));

        app.MapPost("/api/reviews", async (WriteReviewCommand command, ReviewService reviews, CancellationToken cancellationToken) =>
        {
            var review = await reviews.WriteAsync(command, cancellationToken);
            return Results.Created($"/api/reviews/{review.Id}", review);
        });

        app.MapGet("/api/products/{productId:guid}/reviews", async (Guid productId, ReviewService reviews, CancellationToken cancellationToken) =>
            Results.Ok(await reviews.ListByProductAsync(productId, cancellationToken)));
    }

    private static async ValueTask<object?> VerifyCustomer(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var http = context.HttpContext;
        if (!Guid.TryParse(http.User.FindFirst("sub")?.Value, out var userId) || userId == Guid.Empty)
            return Results.Unauthorized();

        var customerId = context.Arguments.OfType<CheckoutCommand>().SingleOrDefault()?.CustomerId
            ?? context.GetArgument<Guid>(0);
        if (http.Request.RouteValues.ContainsKey("id"))
        {
            var ct = http.RequestAborted;
            var id = customerId;
            var orderId = OrderId.From(id);
            if (context.Arguments.Any(arg => arg is CompletePaymentCommand))
            {
                var payments = http.RequestServices.GetRequiredService<IPaymentRepository>();
                var payment = await payments.FindAsync(PaymentId.From(id), ct);
                if (payment is null) return Results.NotFound();
                orderId = payment.OrderId;
            }
            var orders = http.RequestServices.GetRequiredService<IOrderRepository>();
            var order = await orders.FindAsync(orderId, ct);
            if (order is null) return Results.NotFound();
            customerId = order.CustomerId.Value;
        }
        if (customerId != userId) return Results.Forbid();
        return await next(context);
    }
}
