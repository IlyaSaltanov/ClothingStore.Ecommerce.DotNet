using ClothingStore.Domain.Catalog;
using ClothingStore.Domain.Common;
using ClothingStore.Domain.Identity;
using ClothingStore.Domain.Reviews;
using ClothingStore.Domain.Sales;
using ClothingStore.Domain.ValueObjects;

namespace ClothingStore.Domain.Tests;

public class RichModelTests
{
    [Fact]
    public void Product_rejects_price_that_is_not_positive()
    {
        var error = Assert.Throws<DomainException>(() => Product.Create(Draft(price: 0)));
        Assert.Equal("Цена должна быть больше нуля.", error.Message);
    }

    [Fact]
    public void Product_rejects_old_price_that_does_not_make_a_real_discount()
    {
        Assert.Equal("Старая цена должна быть выше текущей.", Assert.Throws<DomainException>(() => Product.Create(Draft(price: 1000, oldPrice: 1000))).Message);
        Assert.Equal("Округлённая скидка должна быть от 1 до 99%.", Assert.Throws<DomainException>(() => Product.Create(Draft(price: 100, oldPrice: 100.5m))).Message);
        Assert.Equal("Округлённая скидка должна быть от 1 до 99%.", Assert.Throws<DomainException>(() => Product.Create(Draft(price: 1, oldPrice: 1000))).Message);
    }

    [Fact]
    public void Product_keeps_discount_as_a_calculation_and_stock_on_the_size()
    {
        var product = Product.Create(Draft(8790, 9990, ("41", 4), ("42", 0)));

        Assert.Equal(12, product.DiscountPercent);
        Assert.Equal(4, product.Available(new SizeLabel("41")));
        Assert.Contains(product.DomainEvents, domainEvent => domainEvent is ProductCreated);

        product.Withdraw(new SizeLabel("41"), 1);
        Assert.Equal(3, product.Available(new SizeLabel("41")));
        Assert.Equal("Размера 41 не хватает на складе.", Assert.Throws<DomainException>(() => product.Withdraw(new SizeLabel("41"), 4)).Message);
        Assert.Equal("Размер уже есть у товара.", Assert.Throws<DomainException>(() => product.Edit(DraftWithSizes(("M", 1), ("m", 2)))).Message);
        Assert.Equal(3, product.Available(new SizeLabel("41")));
    }

    [Fact]
    public void Category_rejects_a_cycle()
    {
        var clothing = Category.Create(CategoryId.New(), "Одежда", new Slug("clothing"), null, []);
        var hoodies = Category.Create(CategoryId.New(), "Худи", new Slug("hoodies"), clothing.Id, []);

        Assert.Equal("Категория не может быть родителем самой себя.", Assert.Throws<DomainException>(() => clothing.Move(clothing.Id, [])).Message);
        Assert.Equal("Категория не может стоять внутри своего потомка.", Assert.Throws<DomainException>(() => clothing.Move(hoodies.Id, [clothing.Id])).Message);
    }

    [Fact]
    public void Cart_cannot_hold_more_than_the_available_size()
    {
        var cart = Cart.Open(CustomerId.New());
        var productId = ProductId.New();
        cart.AddItem(productId, new SizeLabel("M"), 2, available: 3);

        Assert.Equal("На складе меньше, чем вы добавляете в корзину.", Assert.Throws<DomainException>(() => cart.AddItem(productId, new SizeLabel("M"), 2, available: 3)).Message);
        Assert.Equal(2, Assert.Single(cart.Items).Quantity);
    }

    [Fact]
    public void Order_derives_the_total_and_payment_starts_pending()
    {
        var order = Order.Place(
            CustomerId.New(),
            [new OrderLineDraft(ProductId.New(), new SizeLabel("M"), 2, new Money(100.50m))],
            new PostalAddress("Екатеринбург, ул. Мира, 1"));

        Assert.Equal(201.00m, order.Total.Amount);
        Assert.Equal(OrderStatus.Pending, order.Status);
        Assert.Equal("Сумма оплаты должна совпадать с итогом заказа.", Assert.Throws<DomainException>(() => order.MarkPaid(new Money(200m))).Message);

        var payment = Payment.Request(order.Id, order.Total, PaymentMethod.Card);
        Assert.Equal(PaymentStatus.Pending, payment.Status);
        Assert.Null(payment.PaidAt);

        payment.Complete("tx-1");
        order.MarkPaid(payment.Amount);
        Assert.Equal(PaymentStatus.Completed, payment.Status);
        Assert.Equal(OrderStatus.Paid, order.Status);
        Assert.Equal("Отменить можно только заказ, который ещё не оплачен.", Assert.Throws<DomainException>(order.Cancel).Message);
    }

    [Fact]
    public void Review_requires_a_paid_purchase_and_a_rating_from_one_to_five()
    {
        Assert.Equal("Отзыв может оставить только покупатель этого товара.", Assert.Throws<DomainException>(() =>
            Review.Write(CustomerId.New(), ProductId.New(), 5, "Отлично", customerPaidForProduct: false)).Message);
        Assert.Equal("Оценка ставится от 1 до 5.", Assert.Throws<DomainException>(() =>
            Review.Write(CustomerId.New(), ProductId.New(), 0, null, customerPaidForProduct: true)).Message);
    }

    [Fact]
    public void Customer_rejects_a_short_password_before_it_is_hashed()
    {
        Assert.Equal("Пароль должен быть не короче 8 символов.", Assert.Throws<DomainException>(() => Customer.EnsurePasswordIsAcceptable("secret")).Message);
        var customer = Customer.Register("Аня", new EmailAddress("anya@store.local"), "hash", address: null);
        Assert.Equal("anya@store.local", customer.Email.Value);
        Assert.Equal(CustomerRole.Customer, customer.Role);
        customer.GrantAdmin();
        Assert.True(customer.IsAdmin);
    }

    [Fact]
    public void Product_can_keep_a_stable_identifier_for_catalog_seed()
    {
        var id = ProductId.From(Guid.Parse("8a1b2c3d-4e5f-6789-abcd-ef0123456789"));
        var product = Product.Create(id, Draft());
        Assert.Equal(id, product.Id);
    }

    private static ProductDraft DraftWithSizes(params (string Size, int Inventory)[] variants) =>
        Draft(1000, null, variants);

    private static ProductDraft Draft(decimal price = 1000, decimal? oldPrice = null, params (string Size, int Inventory)[] variants)
    {
        var sizes = variants.Length == 0
            ? new[] { new VariantDraft("M", 2) }
            : variants.Select(variant => new VariantDraft(variant.Size, variant.Inventory)).ToArray();

        return new ProductDraft(
            "Худи «Графит»",
            "Свободное худи",
            "Меланжевый футер и плотные манжеты.",
            price,
            oldPrice,
            true,
            Gender.Unisex,
            Season.Demi,
            "серый",
            CategoryId.New(),
            [StyleId.New()],
            [new ImageDraft("https://cdn.example/hoodie.webp", 0)],
            sizes,
            []);
    }
}
