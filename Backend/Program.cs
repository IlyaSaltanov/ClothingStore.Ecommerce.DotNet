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

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    ApplicationDbContext database = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
    database.Database.Migrate();
}

app.UseSwagger();
app.UseSwaggerUI();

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
