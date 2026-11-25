using System.Runtime.CompilerServices;

namespace ClothingStore.Api.Dtos;

public record CreateProductRequest(string Name, decimal Price, string Category, int Inventory);
public record ProductResponse(int Id, string Name, decimal Price);