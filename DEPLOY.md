# Ручной деплой ClothingStore на Linux

Магазин ставлю на сервер, где уже работает Caddy. Свой Caddy не поднимаю и порты 80/443 не занимаю. Снаружи открывается `https://shop.saltanovilya.ru`. Caddy выпускает сертификат и сам разводит пути:

- `/api/*`, `/health`, `/swagger*` идут в контейнер `clothingstore-api`
- `/shop*` идёт в контейнер витрины `clothingstore-web`
- всё остальное идёт в контейнер лендинга `clothingstore-landing`

Внутренний nginx на сервере не использую. Локально оставляю его только чтобы `localhost` открывался одной точкой.

Пути не пересекаются, потому что backend слушает `/api/*`, а серверные маршруты витрины живут под `/shop`: `/shop/api/session`, `/shop/api/catalog-items` и остальные ручки Next.js. Их Caddy отправляет в витрину, а не в ASP.NET.

Каталог, остатки, корзина, заказы и учётные записи лежат в PostgreSQL. При старте API применяет миграции, заполняет стили и категории, в пустую базу записывает 11 демонстрационных товаров и создаёт администратора из `.env`. Повторный старт уже существующие товары не трогает, поэтому правки из админки сохраняются.

## Как связать магазин с Caddy

Оба варианта не публикуют PostgreSQL в интернет.

1. **Общая Docker-сеть `web`.** Так делаю в первую очередь. Caddy видит `clothingstore-api`, `clothingstore-web` и `clothingstore-landing` по имени контейнера.
2. **Только loopback.** API слушает `127.0.0.1:8080`, витрина `127.0.0.1:3001`, лендинг `127.0.0.1:3002`. Этот вариант нужен, если Caddy запущен как служба хоста.

Из контейнера Caddy магазин на `127.0.0.1` не проксирую: для процесса внутри контейнера это сам Caddy.

## Что поставить на сервер

- Docker Engine и плагин Compose
- Git
- уже работающий Caddy
- место под образы, том PostgreSQL и резервные копии

```bash
docker --version
docker compose version
```

## 1. DNS

A-запись `shop.saltanovilya.ru` должна указывать на IP сервера. Пока имя не резолвится, Caddy не получит сертификат.

## 2. Общая сеть

Один раз на сервере:

```bash
docker network create web
```

Контейнер Caddy должен быть в сети `web`. Если Caddy живёт в другом compose-проекте, добавляю сеть `web` к его сервису и не убираю его собственную сеть.

## 3. Блок в Caddyfile

Готовый пример лежит в `deploy/Caddyfile.example`.

Для общей сети:

```caddyfile
shop.saltanovilya.ru {
	encode gzip

	handle /api/* {
		reverse_proxy clothingstore-api:8080
	}
	handle /health {
		reverse_proxy clothingstore-api:8080
	}
	handle /swagger* {
		reverse_proxy clothingstore-api:8080
	}
	handle /shop* {
		reverse_proxy clothingstore-web:3001
	}
	handle {
		reverse_proxy clothingstore-landing:3002
	}
}
```

Caddy сам передаёт `X-Forwarded-For`, `X-Forwarded-Proto` и `X-Forwarded-Host`. API читает эти заголовки. Cookie сессии и refresh на HTTPS получают флаг `Secure`.

После правки перечитываю конфиг Caddy тем способом, которым он уже управляется на сервере. Второй экземпляр Caddy на 80/443 не запускаю.

## 4. Каталог проекта

```bash
sudo mkdir -p /opt/clothingstore
sudo chown "$USER":"$USER" /opt/clothingstore
git clone https://github.com/IlyaSaltanov/ClothingStore.Ecommerce.DotNet.git /opt/clothingstore
cd /opt/clothingstore
git checkout develop
```

Пока эти изменения не влиты в `main`, для проверки беру ветку из pull request.

## 5. Файл `.env`

```bash
cd /opt/clothingstore
cp .env.example .env
```

Заполняю сам:

- `POSTGRES_PASSWORD` – пароль базы. Образ PostgreSQL применяет его только при первом создании тома.
- `AUTH_SIGNING_KEY_BASE64` – `openssl rand -base64 32`. Ключ сохраняю между обновлениями.
- `ADMIN_EMAIL` и `ADMIN_PASSWORD` – учётная запись `/shop/admin`. Пароль не короче 8 символов.

Оставляю:

- `ASPNETCORE_ENVIRONMENT=Production`
- `AUTH_ALLOWED_ORIGIN=https://shop.saltanovilya.ru`
- `AUTH_COOKIE_SECURE=true`
- `PUBLIC_ORIGIN=https://shop.saltanovilya.ru`
- `CATALOG_SEED_DEMO_PRODUCTS=true`

Файл `.env` в git не коммичу.

## 6. Запуск

Общая сеть:

```bash
cd /opt/clothingstore
docker compose -f docker-compose.yml -f docker-compose.server.yml up -d --build
```

Loopback:

```bash
cd /opt/clothingstore
docker compose -f docker-compose.yml -f docker-compose.server.yml -f docker-compose.server.loopback.yml up -d --build
```

Команду `docker compose up` без `-f` на сервере не использую: локальный override поднимет nginx и займёт лишние порты.

Миграции применяются при старте контейнера `api`. Скрипт `deploy/migrate.sh` проверяет health API.

## 7. Проверка

```bash
docker compose -f docker-compose.yml -f docker-compose.server.yml ps
curl -fsS https://shop.saltanovilya.ru/health
curl -fsS https://shop.saltanovilya.ru/shop
```

| Раздел | URL |
| :--- | :--- |
| Лендинг | `https://shop.saltanovilya.ru/` |
| Витрина | `https://shop.saltanovilya.ru/shop` |
| Кабинет покупателя | `https://shop.saltanovilya.ru/shop/account` |
| Админка | `https://shop.saltanovilya.ru/shop/admin` |
| Health API и базы | `https://shop.saltanovilya.ru/health` |

Swagger на рабочем сервере наружу не публикую. Если он нужен для отладки, открываю его только через SSH-туннель.

## Обновление

```bash
cd /opt/clothingstore
git pull
docker compose -f docker-compose.yml -f docker-compose.server.yml up -d --build
```

Caddy перезапускаю только если менялся его Caddyfile.

## Логи

```bash
docker compose -f docker-compose.yml -f docker-compose.server.yml logs -f --tail=200
docker compose -f docker-compose.yml -f docker-compose.server.yml logs -f api
docker compose -f docker-compose.yml -f docker-compose.server.yml logs -f web-app
```

## Резервная копия базы

```bash
cd /opt/clothingstore
./deploy/backup-db.sh
```

Файлы появляются в `backups/`. Этот каталог в git не храню.

Восстановление:

```bash
gunzip -c backups/clothingstore-YYYYMMDDTHHMMSSZ.sql.gz \
  | docker compose -f docker-compose.yml -f docker-compose.server.yml exec -T postgres \
    psql -U postgres -d clothingstore
```

Перед восстановлением останавливаю `api` и `web-app`.

## Локальный запуск

```bash
cp .env.example .env
# для localhost ставлю:
# ASPNETCORE_ENVIRONMENT=Development
# AUTH_ALLOWED_ORIGIN=http://localhost
# AUTH_ALLOWED_ORIGIN_EXTRA=http://localhost:3001
# AUTH_COOKIE_SECURE=false
# заполняю AUTH_SIGNING_KEY_BASE64, POSTGRES_PASSWORD, ADMIN_EMAIL и ADMIN_PASSWORD
docker compose up --build
```

Локально магазин открывается на `http://localhost`, витрина – на `http://localhost/shop`.

## Что пока не делаю

Автоматический деплой пока не настраиваю. Позже его можно собрать так:

1. GitHub Actions на push в `develop`: `dotnet test` и проверка frontend.
2. После ручного вливания в `main` собираю образы.
3. Выкладываю на сервер по SSH: `git pull` и `docker compose ... up -d --build`.
4. Отдельный job для `./deploy/backup-db.sh` перед обновлением.

Секреты CI храню в секретах репозитория, не в файлах проекта.
