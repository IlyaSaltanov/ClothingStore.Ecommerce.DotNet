FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY Directory.Build.props ClothingStore.sln ./
COPY ClothingStore.Domain/ClothingStore.Domain.csproj ClothingStore.Domain/
COPY ClothingStore.Application/ClothingStore.Application.csproj ClothingStore.Application/
COPY ClothingStore.Infrastructure/ClothingStore.Infrastructure.csproj ClothingStore.Infrastructure/
COPY ClothingStore.Api/ClothingStore.Api.csproj ClothingStore.Api/
RUN dotnet restore ClothingStore.Api/ClothingStore.Api.csproj
COPY . ./
RUN dotnet publish ClothingStore.Api/ClothingStore.Api.csproj -c Release -o /app /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl libgssapi-krb5-2 \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /app ./
ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080
USER $APP_UID
ENTRYPOINT ["dotnet", "ClothingStore.Api.dll"]
