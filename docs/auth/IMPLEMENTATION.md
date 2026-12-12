# Авторизация в текущей архитектуре

Статус: подготовлена реализация; её сборка и новые тесты в среде подготовки НЕ подтверждены. Исходные 8 Domain.Tests прошли у разработчика до применения патча. Миграцию AddRefreshSessions нужно сгенерировать командами из инструкции и включить в коммит. Согласование контракта с frontend ещё требуется.

## Ответственность кода

| Файл относительно Backend | Назначение |
|---|---|
| ClothingStore.Domain/Identity/Customer.cs | Существующий пользователь Customer; имя теперь необязательно, пароль 8–128 символов |
| ClothingStore.Domain/Identity/RefreshToken.cs | Хеш сессии, срок действия, отзыв |
| ClothingStore.Application/Identity/AuthService.cs | Вход, обновление, выход; интерфейсы хранилища и генератора |
| ClothingStore.Infrastructure/RefreshTokenCodec.cs | 32 случайных байта refresh и SHA-256 для хранения |
| ClothingStore.Infrastructure/Persistence/SessionStore.cs | Хранение; условный отзыв и создание нового токена в одной транзакции |
| ClothingStore.Infrastructure/Persistence/RefreshTokenConfiguration.cs | Таблица, FK, индексы и ограничения |
| ClothingStore.Api/Auth/AuthEndpoints.cs | HTTP-контракт, cookie, проверка Origin, публичные DTO |
| ClothingStore.Api/Auth/AuthSetup.cs | Проверка JWT, DI, описание Swagger |
| ClothingStore.Api/Auth/JwtTokenIssuer.cs | Выпуск подписанного access token |
| ClothingStore.Auth.Tests | Тесты сервиса и модели без PostgreSQL |
| ClothingStore.Auth.ApiTests | HTTP, PostgreSQL, конкурентный refresh и откат при ошибке |

## Контракт

Для POST /api/auth/* нужен Origin из Auth:AllowedOrigins. Браузер выставляет его сам; curl/Postman должны передать явно. Иначе 403. Ошибка: {"message":"описание"}. JSON использует camelCase.

| Метод и путь | Запрос | Успех | Ошибки |
|---|---|---|---|
| POST /api/auth/register | email, password; name необязателен | 201: id, email, name | 400, 409 |
| POST /api/auth/login | email, password | 200: accessToken, tokenType=Bearer, expiresIn=900; cookie | 400, 401 |
| POST /api/auth/refresh | Без тела; cookie refreshToken | 200: новый access и cookie | 401 |
| POST /api/auth/logout | Без тела; cookie если есть | 204; cookie удалена | 403 при неверном Origin |
| GET /api/users/me | Authorization: Bearer ACCESS | 200: id, email, name | 401 |

Email до 200 символов, нормализуется в нижний регистр после Trim. Имя до 200, пустое преобразуется в null. Пароль 8–128, пробельный запрещён. Регистрация сама не создаёт сессию: после неё выполнить login. Swagger доступен по /swagger, JSON /swagger/v1/swagger.json после запуска API. Согласование frontend не считается выполненным автоматически.

Cookie: HttpOnly, Secure по умолчанию, SameSite=Lax, Path=/api/auth. Access живёт 15 минут; refresh-сессия 30 дней от входа. Ротация сохраняет абсолютный срок сессии. В БД хранится только SHA-256 refresh, пароль — существующий PBKDF2. После logout refresh недействителен; уже выпущенный access действует до истечения. Другие сессии пользователя сохраняются.

## Модель

```mermaid
erDiagram
  Customer ||--o{ RefreshToken : sessions
  Customer {
    uuid Id PK
    varchar Email UK
    varchar Name "nullable"
    varchar PasswordHash
    timestamptz CreatedAt
  }
  RefreshToken {
    uuid Id PK
    uuid CustomerId FK
    varchar TokenHash UK
    timestamptz CreatedAt
    timestamptz ExpiresAt
    timestamptz RevokedAt "nullable"
  }
```

User из постановки соответствует существующему Customer, таблица customers. Новую таблицу пользователей создавать не нужно. refresh_tokens: все поля обязательны, кроме RevokedAt; TokenHash — 64 заглавных hex-символа, уникален. Индексы CustomerId и ExpiresAt, FK с каскадным удалением. ExpiresAt > CreatedAt; RevokedAt отсутствует либо >= CreatedAt. Имя customers.Name становится nullable. Существующие другие поля Customer сохраняются.

## Сценарии frontend

Регистрация: форма → register → 201 → форма входа; 400 исправить поля, 409 предложить вход.
Вход: login → сохранить access в памяти и позволить браузеру принять cookie → me. При 401 показать общую ошибку email/пароля.
Восстановление: при загрузке страницы либо истечении access выполнить один refresh → сохранить новый access → повторить исходный запрос один раз. При 401 очистить локальное состояние и показать вход. Параллельные refresh объединять в один запрос; межвкладочную координацию согласовать с frontend.
Выход: logout → очистить access и данные пользователя → экран входа. При сетевой ошибке не утверждать, что серверная сессия отозвана.
Браузерные запросы с cookie используют credentials: include; текущая SameSite=Lax конфигурация предполагает frontend/API одного site. Для разных site потребуется отдельное согласование cookie, HTTPS и CSRF-защиты.

## Проверки и границы

Новые тесты подготовлены, но не запускались успешно в среде подготовки. Проверяют регистрацию, дубликат, неверный пароль, хеширование, ротацию, старый/истёкший refresh, logout, me без access, истёкший/неверно подписанный JWT, отсутствие секретов в DTO, конкурентность и откат транзакции. Интеграционные тесты создают отдельную случайно названную БД auth_test_* и удаляют только её; нужна локальная тестовая PostgreSQL и право CREATE DATABASE.

Существующие /api/customers и прочие маршруты магазина сохраняются. Этот патч не является аудитом их прав доступа; защита всего магазина остаётся отдельной задачей. Пользовательские интерфейсы в патч не входят.
