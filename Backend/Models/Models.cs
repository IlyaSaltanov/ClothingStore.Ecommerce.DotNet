namespace ClothingStore.Api.Models;

public class Product
{
    public Guid Id { get; set; }
    public string Name { get; set; } = null!;
    public decimal Price { get; set; }
    public string Category { get; set; } = null!;
    public int Inventory { get; set; }
    public DateTimeOffset CreatedAt { get; set; }

    public Product(string name, decimal price, string category, int inventory)
    {
        Id = Guid.NewGuid();
        Name = name;
        Price = price;
        Category = category;
        Inventory = inventory;
        CreatedAt = DateTimeOffset.UtcNow;
    }

    private Product() { }
}

public class User
{
    public Guid Id { get; set; }
    public string Name { get; set; } = null!;
    public string Email { get; set; } = null!;
    public string PasswordHash { get; set; } = null!;
    public string? Address { get; set; }
    public DateTimeOffset CreatedAt { get; set; }

    public User(string name, string email, string passwordHash, string? address = null)
    {
        Id = Guid.NewGuid();
        Name = name;
        Email = email;
        PasswordHash = passwordHash;
        Address = address;
        CreatedAt = DateTimeOffset.UtcNow;
    }

    private User() { }
}

public class Order
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public decimal Total { get; set; }
    public string Status { get; set; } = null!;
    public DateTimeOffset CreatedAt { get; set; }

    public Order(Guid userId, decimal total, string status = "Pending")
    {
        Id = Guid.NewGuid();
        UserId = userId;
        Total = total;
        Status = status;
        CreatedAt = DateTimeOffset.UtcNow;
    }

    private Order() { }
}

public class OrderItem
{
    public long Id { get; set; }
    public Guid OrderId { get; set; }
    public Guid ProductId { get; set; }
    public int Quantity { get; set; }
    public decimal UnitPrice { get; set; }

    public OrderItem(Guid orderId, Guid productId, int quantity, decimal unitPrice)
    {
        OrderId = orderId;
        ProductId = productId;
        Quantity = quantity;
        UnitPrice = unitPrice;
    }

    private OrderItem() { }
}

public class ProductImage
{
    public long Id { get; set; }
    public Guid ProductId { get; set; }
    public string ImageUrl { get; set; } = null!;
    public short SortOrder { get; set; }

    public ProductImage(Guid productId, string imageUrl, short sortOrder = 0)
    {
        ProductId = productId;
        ImageUrl = imageUrl;
        SortOrder = sortOrder;
    }

    private ProductImage() { }
}

public class Cart
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }

    public Cart(Guid userId)
    {
        Id = Guid.NewGuid();
        UserId = userId;
        UpdatedAt = DateTimeOffset.UtcNow;
    }

    private Cart() { }
}

public class CartItem
{
    public long Id { get; set; }
    public Guid CartId { get; set; }
    public Guid ProductId { get; set; }
    public int Quantity { get; set; }

    public CartItem(Guid cartId, Guid productId, int quantity)
    {
        CartId = cartId;
        ProductId = productId;
        Quantity = quantity;
    }

    private CartItem() { }
}

public class Payment
{
    public Guid Id { get; set; }
    public Guid OrderId { get; set; }
    public decimal Amount { get; set; }
    public string Status { get; set; } = null!;
    public string Method { get; set; } = null!;
    public string? TransactionId { get; set; }
    public DateTimeOffset PaidAt { get; set; }

    public Payment(Guid orderId, decimal amount, string method, string status = "Completed", string? transactionId = null)
    {
        Id = Guid.NewGuid();
        OrderId = orderId;
        Amount = amount;
        Method = method;
        Status = status;
        TransactionId = transactionId;
        PaidAt = DateTimeOffset.UtcNow;
    }

    private Payment() { }
}

public class Review
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public Guid ProductId { get; set; }
    public short Rating { get; set; }
    public string? Comment { get; set; }
    public DateTimeOffset CreatedAt { get; set; }

    public Review(Guid userId, Guid productId, short rating, string? comment = null)
    {
        Id = Guid.NewGuid();
        UserId = userId;
        ProductId = productId;
        Rating = rating;
        Comment = comment;
        CreatedAt = DateTimeOffset.UtcNow;
    }

    private Review() { }
}
