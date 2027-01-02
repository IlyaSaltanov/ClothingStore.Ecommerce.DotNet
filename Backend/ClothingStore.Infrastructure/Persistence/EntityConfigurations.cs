using ClothingStore.Domain.Catalog;
using ClothingStore.Domain.Identity;
using ClothingStore.Domain.Reviews;
using ClothingStore.Domain.Sales;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ClothingStore.Infrastructure.Persistence;

public sealed class ProductConfiguration : IEntityTypeConfiguration<Product>
{
    public void Configure(EntityTypeBuilder<Product> builder)
    {
        builder.ToTable("products");
        builder.HasKey(product => product.Id);
        builder.Property(product => product.Id).HasConversion(Conversions.ProductId).ValueGeneratedNever();
        builder.Property(product => product.Name).HasMaxLength(200).IsRequired();
        builder.Property(product => product.ShortDescription).HasMaxLength(300).IsRequired();
        builder.Property(product => product.Description).HasMaxLength(4000).IsRequired();
        builder.Property(product => product.Color).HasMaxLength(80).IsRequired();
        builder.Property(product => product.Price).HasConversion(Conversions.Money).HasColumnType("numeric(12,2)");
        builder.Property(product => product.OldPrice).HasConversion(Conversions.NullableMoney).HasColumnType("numeric(12,2)");
        builder.Property(product => product.Gender).HasConversion<string>().HasMaxLength(16);
        builder.Property(product => product.Season).HasConversion<string>().HasMaxLength(16);
        builder.Property(product => product.CategoryId).HasConversion(Conversions.CategoryId);
        builder.Property(product => product.Version).IsConcurrencyToken();
        builder.Ignore(product => product.DiscountPercent);

        builder.HasMany(product => product.Variants).WithOne().HasForeignKey(variant => variant.ProductId).OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(product => product.Variants).HasField("_variants").UsePropertyAccessMode(PropertyAccessMode.Field);
        builder.HasMany(product => product.Images).WithOne().HasForeignKey(image => image.ProductId).OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(product => product.Images).HasField("_images").UsePropertyAccessMode(PropertyAccessMode.Field);
        builder.HasMany(product => product.Characteristics).WithOne().HasForeignKey(item => item.ProductId).OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(product => product.Characteristics).HasField("_characteristics").UsePropertyAccessMode(PropertyAccessMode.Field);
        builder.HasMany(product => product.Styles).WithOne().HasForeignKey(link => link.ProductId).OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(product => product.Styles).HasField("_styles").UsePropertyAccessMode(PropertyAccessMode.Field);
        builder.HasIndex(product => product.CategoryId);
        builder.HasOne<Category>().WithMany().HasForeignKey(product => product.CategoryId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class ProductVariantConfiguration : IEntityTypeConfiguration<ProductVariant>
{
    public void Configure(EntityTypeBuilder<ProductVariant> builder)
    {
        builder.ToTable("product_variants");
        builder.HasKey(variant => variant.Id);
        builder.Property(variant => variant.Id).ValueGeneratedNever();
        builder.Property(variant => variant.ProductId).HasConversion(Conversions.ProductId);
        builder.Property(variant => variant.Size).HasConversion(Conversions.Size).HasMaxLength(32);
        builder.Property(variant => variant.Stock).HasConversion(Conversions.Stock);
        builder.HasIndex(variant => new { variant.ProductId, variant.Size }).IsUnique();
    }
}

public sealed class ProductImageConfiguration : IEntityTypeConfiguration<ProductImage>
{
    public void Configure(EntityTypeBuilder<ProductImage> builder)
    {
        builder.ToTable("product_images");
        builder.HasKey(image => image.Id);
        builder.Property(image => image.Id).ValueGeneratedNever();
        builder.Property(image => image.ProductId).HasConversion(Conversions.ProductId);
        builder.Property(image => image.Url).HasConversion(Conversions.ImageUrl).HasMaxLength(1000);
    }
}

public sealed class ProductCharacteristicConfiguration : IEntityTypeConfiguration<ProductCharacteristic>
{
    public void Configure(EntityTypeBuilder<ProductCharacteristic> builder)
    {
        builder.ToTable("product_characteristics");
        builder.HasKey(item => item.Id);
        builder.Property(item => item.Id).ValueGeneratedNever();
        builder.Property(item => item.ProductId).HasConversion(Conversions.ProductId);
        builder.Property(item => item.Name).HasMaxLength(80);
        builder.Property(item => item.Value).HasMaxLength(200);
    }
}

public sealed class ProductStyleLinkConfiguration : IEntityTypeConfiguration<ProductStyleLink>
{
    public void Configure(EntityTypeBuilder<ProductStyleLink> builder)
    {
        builder.ToTable("product_styles");
        builder.HasKey(link => new { link.ProductId, link.StyleId });
        builder.Property(link => link.ProductId).HasConversion(Conversions.ProductId);
        builder.Property(link => link.StyleId).HasConversion(Conversions.StyleId);
        builder.HasOne<Style>().WithMany().HasForeignKey(link => link.StyleId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class StyleConfiguration : IEntityTypeConfiguration<Style>
{
    public void Configure(EntityTypeBuilder<Style> builder)
    {
        builder.ToTable("styles");
        builder.HasKey(style => style.Id);
        builder.Property(style => style.Id).HasConversion(Conversions.StyleId).ValueGeneratedNever();
        builder.Property(style => style.Name).HasMaxLength(80);
        builder.Property(style => style.Slug).HasConversion(Conversions.Slug).HasMaxLength(80);
        builder.HasIndex(style => style.Slug).IsUnique();
    }
}

public sealed class CategoryConfiguration : IEntityTypeConfiguration<Category>
{
    public void Configure(EntityTypeBuilder<Category> builder)
    {
        builder.ToTable("categories");
        builder.HasKey(category => category.Id);
        builder.Property(category => category.Id).HasConversion(Conversions.CategoryId).ValueGeneratedNever();
        builder.Property(category => category.Name).HasMaxLength(80);
        builder.Property(category => category.Slug).HasConversion(Conversions.Slug).HasMaxLength(80);
        builder.Property(category => category.ParentId).HasConversion(Conversions.NullableCategoryId);
        builder.HasIndex(category => category.Slug).IsUnique();
        builder.HasOne<Category>().WithMany().HasForeignKey(category => category.ParentId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class CustomerConfiguration : IEntityTypeConfiguration<Customer>
{
    public void Configure(EntityTypeBuilder<Customer> builder)
    {
        builder.ToTable("customers");
        builder.HasKey(customer => customer.Id);
        builder.Property(customer => customer.Id).HasConversion(Conversions.CustomerId).ValueGeneratedNever();
        builder.Property(customer => customer.Name).HasMaxLength(200).IsRequired(false);
        builder.Property(customer => customer.Email).HasConversion(Conversions.Email).HasMaxLength(200);
        builder.Property(customer => customer.PasswordHash).HasMaxLength(500);
        builder.Property(customer => customer.Address).HasConversion(Conversions.NullableAddress).HasMaxLength(500);
        builder.Property(customer => customer.Role).HasConversion<string>().HasMaxLength(16);
        builder.HasIndex(customer => customer.Email).IsUnique();
    }
}

public sealed class CartConfiguration : IEntityTypeConfiguration<Cart>
{
    public void Configure(EntityTypeBuilder<Cart> builder)
    {
        builder.ToTable("carts");
        builder.HasKey(cart => cart.Id);
        builder.Property(cart => cart.Id).HasConversion(Conversions.CartId).ValueGeneratedNever();
        builder.Property(cart => cart.CustomerId).HasConversion(Conversions.CustomerId);
        builder.HasIndex(cart => cart.CustomerId).IsUnique();
        builder.HasOne<Customer>().WithMany().HasForeignKey(cart => cart.CustomerId).OnDelete(DeleteBehavior.Cascade);
        builder.HasMany(cart => cart.Items).WithOne().HasForeignKey(item => item.CartId).OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(cart => cart.Items).HasField("_items").UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}

public sealed class CartItemConfiguration : IEntityTypeConfiguration<CartItem>
{
    public void Configure(EntityTypeBuilder<CartItem> builder)
    {
        builder.ToTable("cart_items");
        builder.HasKey(item => item.Id);
        builder.Property(item => item.Id).ValueGeneratedNever();
        builder.Property(item => item.CartId).HasConversion(Conversions.CartId);
        builder.Property(item => item.ProductId).HasConversion(Conversions.ProductId);
        builder.Property(item => item.Size).HasConversion(Conversions.Size).HasMaxLength(32);
        builder.HasIndex(item => new { item.CartId, item.ProductId, item.Size }).IsUnique();
        builder.HasOne<Product>().WithMany().HasForeignKey(item => item.ProductId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class OrderConfiguration : IEntityTypeConfiguration<Order>
{
    public void Configure(EntityTypeBuilder<Order> builder)
    {
        builder.ToTable("orders");
        builder.HasKey(order => order.Id);
        builder.Property(order => order.Id).HasConversion(Conversions.OrderId).ValueGeneratedNever();
        builder.Property(order => order.CustomerId).HasConversion(Conversions.CustomerId);
        builder.Property(order => order.Status).HasConversion<string>().HasMaxLength(16);
        builder.Property(order => order.Address).HasConversion(Conversions.Address).HasMaxLength(500);
        builder.Ignore(order => order.Total);
        builder.HasMany(order => order.Lines).WithOne().HasForeignKey(line => line.OrderId).OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(order => order.Lines).HasField("_lines").UsePropertyAccessMode(PropertyAccessMode.Field);
        builder.HasIndex(order => order.CustomerId);
        builder.HasOne<Customer>().WithMany().HasForeignKey(order => order.CustomerId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class OrderLineConfiguration : IEntityTypeConfiguration<OrderLine>
{
    public void Configure(EntityTypeBuilder<OrderLine> builder)
    {
        builder.ToTable("order_lines");
        builder.HasKey(line => line.Id);
        builder.Property(line => line.Id).ValueGeneratedNever();
        builder.Property(line => line.OrderId).HasConversion(Conversions.OrderId);
        builder.Property(line => line.ProductId).HasConversion(Conversions.ProductId);
        builder.Property(line => line.Size).HasConversion(Conversions.Size).HasMaxLength(32);
        builder.Property(line => line.UnitPrice).HasConversion(Conversions.Money).HasColumnType("numeric(12,2)");
        builder.Ignore(line => line.LineTotal);
        builder.HasOne<Product>().WithMany().HasForeignKey(line => line.ProductId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class PaymentConfiguration : IEntityTypeConfiguration<Payment>
{
    public void Configure(EntityTypeBuilder<Payment> builder)
    {
        builder.ToTable("payments");
        builder.HasKey(payment => payment.Id);
        builder.Property(payment => payment.Id).HasConversion(Conversions.PaymentId).ValueGeneratedNever();
        builder.Property(payment => payment.OrderId).HasConversion(Conversions.OrderId);
        builder.Property(payment => payment.Amount).HasConversion(Conversions.Money).HasColumnType("numeric(12,2)");
        builder.Property(payment => payment.Method).HasConversion<string>().HasMaxLength(16);
        builder.Property(payment => payment.Status).HasConversion<string>().HasMaxLength(16);
        builder.Property(payment => payment.TransactionId).HasMaxLength(120);
        builder.Property(payment => payment.FailureReason).HasMaxLength(300);
        builder.HasIndex(payment => payment.OrderId).IsUnique();
        builder.HasOne<Order>().WithMany().HasForeignKey(payment => payment.OrderId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class ReviewConfiguration : IEntityTypeConfiguration<Review>
{
    public void Configure(EntityTypeBuilder<Review> builder)
    {
        builder.ToTable("reviews");
        builder.HasKey(review => review.Id);
        builder.Property(review => review.Id).HasConversion(Conversions.ReviewId).ValueGeneratedNever();
        builder.Property(review => review.CustomerId).HasConversion(Conversions.CustomerId);
        builder.Property(review => review.ProductId).HasConversion(Conversions.ProductId);
        builder.Property(review => review.Rating).HasConversion(Conversions.Rating);
        builder.Property(review => review.Comment).HasMaxLength(2000);
        builder.HasIndex(review => new { review.CustomerId, review.ProductId }).IsUnique();
        builder.HasIndex(review => review.ProductId);
        builder.HasOne<Customer>().WithMany().HasForeignKey(review => review.CustomerId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne<Product>().WithMany().HasForeignKey(review => review.ProductId).OnDelete(DeleteBehavior.Restrict);
    }
}
