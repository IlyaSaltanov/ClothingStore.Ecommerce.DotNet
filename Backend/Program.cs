using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using ClothingStore.Api.Data;
using ClothingStore.Api.Models;
using ClothingStore.Api.Dtos;


var builder = WebApplication.CreateBuilder(args);

var connectionString =
    builder.Configuration.GetConnectionString("DefaultConnection")
        ?? throw new InvalidOperationException("Connection string"
        + "'DefaultConnection' not found.");

builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseNpgsql(connectionString));

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
        policy.AllowAnyOrigin()
              .AllowAnyHeader()
              .AllowAnyMethod());
});

builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
});

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    ApplicationDbContext database = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
    database.Database.Migrate();
}

app.UseForwardedHeaders();
app.UseCors();

app.UseSwagger();
app.UseSwaggerUI();

app.MapGet("/health", async (ApplicationDbContext database, CancellationToken cancellationToken) =>
{
    bool canConnect = await database.Database.CanConnectAsync(cancellationToken);
    return canConnect
        ? Results.Ok(new { status = "healthy" })
        : Results.Json(new { status = "unhealthy" }, statusCode: StatusCodes.Status503ServiceUnavailable);
});

IResult GetAllProducts(ApplicationDbContext database)
{
    List<Product> products = database.Products.ToList();
    return Results.Ok(products);
}

IResult GetProductById(Guid id, ApplicationDbContext database)
{
    Product? product = database.Products.Find(id);

    if (product is null)
    {
        return Results.NotFound();
    }

    return Results.Ok(product);
}

IResult CreateProduct(CreateProductRequest request, ApplicationDbContext database)
{
    Product product = new Product(request.Name, request.Price, request.Category, request.Inventory);

    database.Products.Add(product);
    database.SaveChanges();

    return Results.Created($"/api/products/{product.Id}", product);
}

app.MapGet("/api/products", GetAllProducts);
app.MapGet("/api/products/{id:guid}", GetProductById);
app.MapPost("/api/products", CreateProduct);

app.Run();
