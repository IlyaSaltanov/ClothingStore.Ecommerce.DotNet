using ClothingStore.Domain;
using ClothingStore.Domain.Common;
using ClothingStore.Domain.Identity;
using ClothingStore.Domain.ValueObjects;

namespace ClothingStore.Application.Identity;

public interface IPasswordHasher
{
    string Hash(string password);
    bool Verify(string password, string passwordHash);
}

public sealed record RegisterCustomerCommand(string? Name, string Email, string Password, string? Address);
public sealed record LoginCustomerCommand(string Email, string Password);
public sealed record CustomerDetails(Guid Id, string? Name, string Email, string? Address, string Role, DateTimeOffset CreatedAt);

public sealed class CustomerService(ICustomerRepository customers, IPasswordHasher passwords, IUnitOfWork unitOfWork)
{
    public async Task<CustomerDetails> RegisterAsync(RegisterCustomerCommand command, CancellationToken cancellationToken)
    {
        Customer.EnsurePasswordIsAcceptable(command.Password);
        var email = new EmailAddress(command.Email);
        if (await customers.FindByEmailAsync(email, cancellationToken) is not null)
            throw new ConflictException("Покупатель с такой почтой уже зарегистрирован.");

        PostalAddress? address = string.IsNullOrWhiteSpace(command.Address) ? null : new PostalAddress(command.Address);
        var customer = Customer.Register(command.Name, email, passwords.Hash(command.Password), address);
        await customers.AddAsync(customer, cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return ToDetails(customer);
    }

    public async Task<CustomerDetails> LoginAsync(LoginCustomerCommand command, CancellationToken cancellationToken)
    {
        var customer = await customers.FindByEmailAsync(new EmailAddress(command.Email), cancellationToken);
        if (customer is null || !passwords.Verify(command.Password, customer.PasswordHash))
            throw new UnauthorizedException("Проверьте электронную почту и пароль.");

        return ToDetails(customer);
    }

    public async Task<CustomerDetails> GetAsync(Guid id, CancellationToken cancellationToken)
    {
        var customer = await customers.FindAsync(CustomerId.From(id), cancellationToken)
            ?? throw new NotFoundException("Покупатель не найден.");
        return ToDetails(customer);
    }

    private static CustomerDetails ToDetails(Customer customer) =>
        new(customer.Id.Value, customer.Name, customer.Email.Value, customer.Address?.Line, CustomerRoles.Format(customer.Role), customer.CreatedAt);
}
