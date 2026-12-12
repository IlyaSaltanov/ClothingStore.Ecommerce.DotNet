using System.Text.Json;
using ClothingStore.Application;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace ClothingStore.Api;

public static class ApiErrors
{
    public static void UseApiErrors(this WebApplication app)
    {
        app.UseExceptionHandler(handler => handler.Run(async context =>
        {
            var error = context.Features.Get<Microsoft.AspNetCore.Diagnostics.IExceptionHandlerFeature>()?.Error;
            var (status, message) = error switch
            {
                BadHttpRequestException exception => (exception.StatusCode, "Некорректный запрос."),
                Domain.Common.DomainException exception => (StatusCodes.Status400BadRequest, exception.Message),
                NotFoundException exception => (StatusCodes.Status404NotFound, exception.Message),
                ConflictException exception => (StatusCodes.Status409Conflict, exception.Message),
                UnauthorizedException exception => (StatusCodes.Status401Unauthorized, exception.Message),
                DbUpdateConcurrencyException => (StatusCodes.Status409Conflict, "Данные изменились параллельно. Повторите действие."),
                DbUpdateException exception when exception.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation }
                    => (StatusCodes.Status409Conflict, "Такая запись уже существует."),
                _ => (StatusCodes.Status500InternalServerError, "Внутренняя ошибка.")
            };

            context.Response.StatusCode = status;
            context.Response.ContentType = "application/json";
            await context.Response.WriteAsync(JsonSerializer.Serialize(new { message }));
        }));
    }
}
