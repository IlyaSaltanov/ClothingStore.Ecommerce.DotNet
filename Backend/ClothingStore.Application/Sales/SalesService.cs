using ClothingStore.Domain;
using ClothingStore.Domain.Common;
using ClothingStore.Domain.Sales;
using ClothingStore.Domain.ValueObjects;

namespace ClothingStore.Application.Sales;

public sealed class CartService(ICartRepository carts, ICustomerRepository customers, IProductRepository products, IUnitOfWork unitOfWork)
{
    public async Task<CartDetails> GetAsync(Guid customerId, CancellationToken cancellationToken)
    {
        await EnsureCustomerAsync(customerId, cancellationToken);
        var cart = await carts.FindByCustomerAsync(CustomerId.From(customerId), cancellationToken);
        return cart is null
            ? new CartDetails(customerId, [])
            : Map(cart);
    }

    public async Task<CartDetails> AddItemAsync(Guid customerId, AddCartItemCommand command, CancellationToken cancellationToken)
    {
        var ownerId = await EnsureCustomerAsync(customerId, cancellationToken);
        var product = await products.FindAsync(ProductId.From(command.ProductId), cancellationToken)
            ?? throw new NotFoundException("Товар не найден.");
        var size = new SizeLabel(command.Size);
        var cart = await carts.FindByCustomerAsync(ownerId, cancellationToken);
        if (cart is null)
        {
            cart = Cart.Open(ownerId);
            await carts.AddAsync(cart, cancellationToken);
        }

        cart.AddItem(product.Id, size, command.Quantity, product.Available(size));
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Map(cart);
    }

    public async Task<CartDetails> ChangeQuantityAsync(Guid customerId, ChangeCartItemCommand command, CancellationToken cancellationToken)
    {
        var ownerId = await EnsureCustomerAsync(customerId, cancellationToken);
        var cart = await carts.FindByCustomerAsync(ownerId, cancellationToken)
            ?? throw new NotFoundException("Корзина пуста.");
        var product = await products.FindAsync(ProductId.From(command.ProductId), cancellationToken)
            ?? throw new NotFoundException("Товар не найден.");
        var size = new SizeLabel(command.Size);
        var available = command.Quantity == 0 ? 0 : product.Available(size);
        cart.ChangeQuantity(product.Id, size, command.Quantity, available);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Map(cart);
    }

    public async Task<CartDetails> RemoveItemAsync(Guid customerId, Guid productId, string size, CancellationToken cancellationToken)
    {
        var ownerId = await EnsureCustomerAsync(customerId, cancellationToken);
        var cart = await carts.FindByCustomerAsync(ownerId, cancellationToken)
            ?? throw new NotFoundException("Корзина пуста.");
        cart.RemoveItem(ProductId.From(productId), new SizeLabel(size));
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Map(cart);
    }

    private async Task<CustomerId> EnsureCustomerAsync(Guid customerId, CancellationToken cancellationToken)
    {
        var id = CustomerId.From(customerId);
        if (await customers.FindAsync(id, cancellationToken) is null)
            throw new NotFoundException("Покупатель не найден.");
        return id;
    }

    private static CartDetails Map(Cart cart) => new(
        cart.CustomerId.Value,
        cart.Items.Select(item => new CartItemDetails(item.ProductId.Value, item.Size.Value, item.Quantity)).ToArray());
}

public sealed class CheckoutService(
    ICartRepository carts,
    ICustomerRepository customers,
    IProductRepository products,
    IOrderRepository orders,
    IPaymentRepository payments,
    IUnitOfWork unitOfWork)
{
    public async Task<CheckoutDetails> CheckoutAsync(CheckoutCommand command, CancellationToken cancellationToken)
    {
        var customerId = CustomerId.From(command.CustomerId);
        if (await customers.FindAsync(customerId, cancellationToken) is null)
            throw new NotFoundException("Покупатель не найден.");

        var cart = await carts.FindByCustomerAsync(customerId, cancellationToken);
        if (cart is null || cart.Items.Count == 0)
            throw new DomainException("Корзина пуста.");

        var lines = new List<OrderLineDraft>();
        foreach (var item in cart.Items.ToArray())
        {
            var product = await products.FindAsync(item.ProductId, cancellationToken)
                ?? throw new NotFoundException("Товар из корзины больше не продаётся.");
            product.Withdraw(item.Size, item.Quantity);
            lines.Add(new OrderLineDraft(product.Id, item.Size, item.Quantity, product.Price));
        }

        var order = Order.Place(customerId, lines, new PostalAddress(command.Address));
        var payment = Payment.Request(order.Id, order.Total, PaymentMethods.Parse(command.Method));
        cart.Clear();
        await orders.AddAsync(order, cancellationToken);
        await payments.AddAsync(payment, cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return new CheckoutDetails(await ToDetailsAsync(order, cancellationToken), payment.Id.Value, payment.Status.ToString().ToLowerInvariant());
    }

    public async Task<OrderDetails> PayAsync(Guid paymentId, CompletePaymentCommand command, CancellationToken cancellationToken)
    {
        var payment = await payments.FindAsync(PaymentId.From(paymentId), cancellationToken)
            ?? throw new NotFoundException("Оплата не найдена.");
        var order = await orders.FindAsync(payment.OrderId, cancellationToken)
            ?? throw new NotFoundException("Заказ не найден.");

        payment.Complete(command.TransactionId);
        order.MarkPaid(payment.Amount);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return await ToDetailsAsync(order, cancellationToken);
    }

    public async Task<OrderDetails> CancelAsync(Guid orderId, CancellationToken cancellationToken)
    {
        var order = await orders.FindAsync(OrderId.From(orderId), cancellationToken)
            ?? throw new NotFoundException("Заказ не найден.");

        var payment = await payments.FindByOrderAsync(order.Id, cancellationToken);
        if (payment is { Status: PaymentStatus.Pending })
            payment.Fail("Заказ отменён.");

        var lines = order.Lines.ToArray();
        order.Cancel();
        foreach (var line in lines)
        {
            var product = await products.FindAsync(line.ProductId, cancellationToken)
                ?? throw new NotFoundException("Товар из заказа больше не существует.");
            product.Restock(line.Size, line.Quantity);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return await ToDetailsAsync(order, cancellationToken);
    }

    public async Task<OrderDetails> GetAsync(Guid orderId, CancellationToken cancellationToken)
    {
        var order = await orders.FindAsync(OrderId.From(orderId), cancellationToken)
            ?? throw new NotFoundException("Заказ не найден.");
        return await ToDetailsAsync(order, cancellationToken);
    }

    public async Task<IReadOnlyList<OrderDetails>> ListByCustomerAsync(Guid customerId, CancellationToken cancellationToken)
    {
        var ordersOfCustomer = await orders.ListByCustomerAsync(CustomerId.From(customerId), cancellationToken);
        var details = new List<OrderDetails>(ordersOfCustomer.Count);
        foreach (var order in ordersOfCustomer)
            details.Add(await ToDetailsAsync(order, cancellationToken));
        return details;
    }

    private async Task<OrderDetails> ToDetailsAsync(Order order, CancellationToken cancellationToken)
    {
        var names = new Dictionary<Guid, string>();
        foreach (var line in order.Lines)
        {
            if (names.ContainsKey(line.ProductId.Value))
                continue;
            var product = await products.FindAsync(line.ProductId, cancellationToken);
            names[line.ProductId.Value] = product?.Name ?? "Товар недоступен";
        }

        return OrderMapper.ToDetails(order, names);
    }
}

public static class OrderMapper
{
    public static OrderDetails ToDetails(Order order, IReadOnlyDictionary<Guid, string> names) => new(
        order.Id.Value,
        order.CustomerId.Value,
        order.Status.ToString().ToLowerInvariant(),
        order.Address.Line,
        order.Total.Amount,
        order.CreatedAt,
        order.PaidAt,
        order.Lines.Select(line => new OrderLineDetails(
            line.ProductId.Value,
            names.GetValueOrDefault(line.ProductId.Value, "Товар недоступен"),
            line.Size.Value,
            line.Quantity,
            line.UnitPrice.Amount,
            line.LineTotal.Amount)).ToArray());
}
