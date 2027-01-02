# Ручной деплой ClothingStore на Linux

Проект рассчитан на сервер, где уже работает Caddy. Магазин свой Caddy не поднимает и порты 80/443 не занимает. Снаружи пользователи открывают домен магазина, Caddy выпускает сертификат и передаёт запросы во внутренний HTTP-шлюз.

Витрина и лендинг остаются отдельными контейнерами Next.js. Их нельзя отдать статикой из ASP.NET: у витрины есть серверные маршруты сессии, корзины и админки. Поэтому Caddy проксирует один вход — контейнер `clothingstore-gateway`. Шлюз уже разводит `/` на лендинг, `/shop` на витрину, `/api`, `/health` и `/swagger` на backend.

Каталог, остатки, корзина, заказы и учётные записи хранятся в PostgreSQL. При старте API сам применяет миграции, заполняет стили и категории, при пустой базе может записать демонстрационные товары и создаёт администратора из переменных окружения.

## Что выбрать для связи с Caddy

Есть два рабочих варианта. Оба не публикуют PostgreSQL и backend в интернет.

1. **Общая Docker-сеть `web` (рекомендуется).** Caddy и шлюз магазина видят друг друга по имени контейнера. На хосте ничего дополнительно не открывается.
2. **Только loopback.** Шлюз слушает `127.0.0.1:8088`. Так удобно, если Caddy запущен не в Docker, а как служба хоста. Снаружи этот порт не торчит.

Не проксируйте магазин на `127.0.0.1` из контейнера Caddy: для процесса внутри контейнера это сам Caddy, а не соседний сервис.

## Что установить на сервер

- Docker Engine и плагин Compose
- Git
- уже работающий Caddy
- свободное место под образы, том PostgreSQL и резервные копии

Проверка:

```bash
docker --version
docker compose version
```

## 1. DNS

Создайте A-запись домена магазина на IP сервера. Пока имя не указывает на сервер, Caddy не получит сертификат. В инструкции домен обозначен как `ВАШ-ДОМЕН`.

## 2. Общая сеть

Один раз на сервере:

```bash
docker network create web
```

Если сеть уже есть, Docker сообщит об этом. Повторно создавать её не нужно.

Контейнер Caddy должен состоять в сети `web`. Если Caddy живёт в другом compose-проекте, добавьте сеть `web` к его сервису и не убирайте его собственную сеть.

## 3. Блок в Caddyfile

Пример лежит в `deploy/Caddyfile.example`.

Для общей сети:

```caddyfile
ВАШ-ДОМЕН {
	encode gzip
	reverse_proxy clothingstore-gateway:80
}
```

Для loopback:

```caddyfile
ВАШ-ДОМЕН {
	encode gzip
	reverse_proxy 127.0.0.1:8088
}
```

После правки перечитайте конфиг Caddy тем способом, которым он уже управляется на сервере. Второй экземпляр Caddy на 80/443 не запускайте.

## 4. Каталог проекта

Положите репозиторий отдельно, например в `/opt/clothingstore`.

```bash
sudo mkdir -p /opt/clothingstore
sudo chown "$USER":"$USER" /opt/clothingstore
git clone https://github.com/IlyaSaltanov/ClothingStore.Ecommerce.DotNet.git /opt/clothingstore
cd /opt/clothingstore
git checkout develop
```

Пока изменения этой работы не влиты в `main`, для проверки берите ветку `develop` или feature-ветку из pull request.

## 5. Файл `.env`

```bash
cd /opt/clothingstore
cp .env.example .env
```

Заполните как минимум:

- `POSTGRES_PASSWORD` — пароль базы. Образ PostgreSQL применяет его только при первом создании тома.
- `AUTH_SIGNING_KEY_BASE64` — случайный ключ: `openssl rand -base64 32`. Сохраните его между обновлениями, иначе все сессии станут недействительны.
- `AUTH_ALLOWED_ORIGIN=https://ВАШ-ДОМЕН` — точный origin браузера, без завершающего слэша.
- `AUTH_COOKIE_SECURE=true` на сервере с HTTPS.
- `ASPNETCORE_ENVIRONMENT=Production`
- `ADMIN_EMAIL` и `ADMIN_PASSWORD` — учётная запись панели `/shop/admin`. Пароль не короче 8 символов.

`CATALOG_SEED_DEMO_PRODUCTS=true` заполняет пустую базу демонстрационным ассортиментом, чтобы витрина открывалась сразу. Если нужен пустой каталог, поставьте `false` и публикуйте товары через админку.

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

Команда `docker compose up` без `-f` на сервере не подходит: локальный `docker-compose.override.yml` попытается занять порты 80, 5216 и 5433.

Миграции применяются при старте контейнера `api`. Отдельный скрипт `deploy/migrate.sh` проверяет health API и напоминает, что повторный прогон делается перезапуском этого сервиса.

## 7. Проверка

```bash
docker compose -f docker-compose.yml -f docker-compose.server.yml ps
curl -fsS https://ВАШ-ДОМЕН/health
curl -fsS https://ВАШ-ДОМЕН/shop
```

| Раздел | URL |
| :--- | :--- |
| Лендинг | `https://ВАШ-ДОМЕН/` |
| Витрина | `https://ВАШ-ДОМЕН/shop` |
| Кабинет покупателя | `https://ВАШ-ДОМЕН/shop/account` |
| Админка | `https://ВАШ-ДОМЕН/shop/admin` |
| Health API и базы | `https://ВАШ-ДОМЕН/health` |

Swagger на рабочем сервере лучше не публиковать наружу. Если он нужен для отладки, откройте его только через SSH-туннель к внутреннему API.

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

Файлы появятся в `backups/`. Этот каталог в git не хранится. Имеет смысл копировать архивы с сервера на другую машину.

Восстановление из копии:

```bash
gunzip -c backups/clothingstore-YYYYMMDDTHHMMSSZ.sql.gz \
  | docker compose -f docker-compose.yml -f docker-compose.server.yml exec -T postgres \
    psql -U postgres -d clothingstore
```

Перед восстановлением остановите `api` и `web-app`, чтобы они не писали в базу во время заливки.

## Локальный запуск

```bash
cp .env.example .env
# заполните AUTH_SIGNING_KEY_BASE64, POSTGRES_PASSWORD и ADMIN_PASSWORD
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
