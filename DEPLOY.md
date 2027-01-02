# Ручной деплой ClothingStore на Linux

Проект рассчитан на сервер, где уже работает Caddy. Магазин свой Caddy не поднимает и порты 80/443 не занимает. Снаружи пользователи открывают `https://shop.saltanovilya.ru`. Caddy выпускает сертификат и сам разводит пути:

- `/api/*`, `/health`, `/swagger*` → контейнер `clothingstore-api`
- `/shop*` → контейнер витрины `clothingstore-web`
- всё остальное → контейнер лендинга `clothingstore-landing`

Внутренний nginx-шлюз на сервере не используется. Локально его можно оставить только для удобного `localhost`.

Почему пути не пересекаются: backend слушает `/api/*`, а серверные маршруты Next.js витрины живут под basePath `/shop`, то есть `/shop/api/session`, `/shop/api/catalog-items` и остальные ручки витрины. Их Caddy отправляет в Next.js, а не в ASP.NET.

Каталог, остатки, корзина, заказы и учётные записи хранятся в PostgreSQL. При старте API применяет миграции, заполняет стили и категории, в пустую базу записывает 11 демонстрационных товаров и создаёт администратора из `.env`. Повторный старт сид не трогает уже существующие товары.

## Что выбрать для связи с Caddy

Оба варианта не публикуют PostgreSQL в интернет.

1. **Общая Docker-сеть `web` (рекомендуется).** Caddy видит `clothingstore-api`, `clothingstore-web` и `clothingstore-landing` по имени контейнера.
2. **Только loopback.** API слушает `127.0.0.1:8080`, витрина `127.0.0.1:3001`, лендинг `127.0.0.1:3002`. Так удобно, если Caddy запущен как служба хоста.

Не проксируйте магазин на `127.0.0.1` из контейнера Caddy: для процесса внутри контейнера это сам Caddy.

## Что установить на сервер

- Docker Engine и плагин Compose
- Git
- уже работающий Caddy
- свободное место под образы, том PostgreSQL и резервные копии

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

Контейнер Caddy должен состоять в сети `web`. Если Caddy живёт в другом compose-проекте, добавьте сеть `web` к его сервису и не убирайте его собственную сеть.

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

После правки перечитайте конфиг Caddy тем способом, которым он уже управляется на сервере. Второй экземпляр Caddy на 80/443 не запускайте.

## 4. Каталог проекта

```bash
sudo mkdir -p /opt/clothingstore
sudo chown "$USER":"$USER" /opt/clothingstore
git clone https://github.com/IlyaSaltanov/ClothingStore.Ecommerce.DotNet.git /opt/clothingstore
cd /opt/clothingstore
git checkout develop
```

Пока изменения этой работы не влиты в `main`, для проверки берите ветку из pull request.

## 5. Файл `.env`

```bash
cd /opt/clothingstore
cp .env.example .env
```

Заполните сами:

- `POSTGRES_PASSWORD` — пароль базы. Образ PostgreSQL применяет его только при первом создании тома.
- `AUTH_SIGNING_KEY_BASE64` — `openssl rand -base64 32`. Сохраните ключ между обновлениями.
- `ADMIN_EMAIL` и `ADMIN_PASSWORD` — учётная запись `/shop/admin`. Пароль не короче 8 символов.

Оставьте:

- `ASPNETCORE_ENVIRONMENT=Production`
- `AUTH_ALLOWED_ORIGIN=https://shop.saltanovilya.ru`
- `AUTH_COOKIE_SECURE=true`
- `PUBLIC_ORIGIN=https://shop.saltanovilya.ru`
- `CATALOG_SEED_DEMO_PRODUCTS=true`

Файл `.env` в git не коммитьте.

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

Команда `docker compose up` без `-f` на сервере не подходит: локальный override поднимет nginx и займёт лишние порты.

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

Swagger на рабочем сервере лучше не публиковать наружу. Если он нужен для отладки, откройте его только через SSH-туннель.

## Обновление

```bash
cd /opt/clothingstore
git pull
docker compose -f docker-compose.yml -f docker-compose.server.yml up -d --build
```

Caddy перезапускайте только если менялся его Caddyfile.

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

Файлы появятся в `backups/`. Этот каталог в git не хранится.

Восстановление:

```bash
gunzip -c backups/clothingstore-YYYYMMDDTHHMMSSZ.sql.gz \
  | docker compose -f docker-compose.yml -f docker-compose.server.yml exec -T postgres \
    psql -U postgres -d clothingstore
```

Перед восстановлением остановите `api` и `web-app`.

## Локальный запуск

```bash
cp .env.example .env
# для localhost поставьте:
# ASPNETCORE_ENVIRONMENT=Development
# AUTH_ALLOWED_ORIGIN=http://localhost
# AUTH_ALLOWED_ORIGIN_EXTRA=http://localhost:3001
# AUTH_COOKIE_SECURE=false
# заполните AUTH_SIGNING_KEY_BASE64, POSTGRES_PASSWORD, ADMIN_EMAIL и ADMIN_PASSWORD
docker compose up --build
```

Локально магазин открывается на `http://localhost`, витрина — на `http://localhost/shop`.

## Что пока не делается

Автоматический деплой в этой задаче не настраивается. Позже его можно собрать так:

1. GitHub Actions на push в `develop`: `dotnet test` и проверка frontend.
2. После ручного вливания в `main` — сборка образов.
3. Выкладка на сервер по SSH: `git pull` и `docker compose ... up -d --build`.
4. Отдельный job для `./deploy/backup-db.sh` перед обновлением.

Секреты CI храните в секретах репозитория, не в файлах проекта.
