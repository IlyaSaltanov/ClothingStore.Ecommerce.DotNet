# Запуск рядом с Caddy audio-recorder

Порты 80 и 443 на сервере уже занимает контейнер `audio-recorder-caddy-1`. Этот проект свой Caddy не поднимает и эти порты не занимает. Сертификат Let's Encrypt получает тот же Caddy — по отдельному домену. Внутри Docker Nginx только разводит запросы между лендингом, витриной и API и наружу не публикуется.

Схема: браузер открывает домен магазина → Caddy смотрит на имя сайта → отправляет запрос в контейнер `clothingstore-gateway` по общей сети `web`. audio-recorder на своём домене продолжает работать.

## Что занимает порты

| Адрес | Кто | Этот проект |
| :--- | :--- | :--- |
| 80 и 443 | `audio-recorder-caddy-1` | не трогает |
| 127.0.0.1:8080 | приложение audio-recorder | не трогает |
| 127.0.0.1:5433 | PostgreSQL audio-recorder | не трогает |

Postgres магазина живёт только во внутренней сети своего compose, без проброса на хост.

## 1. DNS

У регистратора создайте A-запись нового имени на `95.214.9.43`. Отдельный IP не нужен. Удобный вариант — поддомен, например `shop.saltanovilya.ru`. Дальше в инструкции это имя обозначено как `ВАШ-ДОМЕН`: подставьте своё.

Пока запись не укажет на сервер, Caddy не получит сертификат.

## 2. Общая сеть

На сервере один раз:

```bash
docker network create web
```

Если сеть уже есть, команда ответит, что она существует. Это нормально, создавать второй раз не нужно.

Caddy сейчас в сети audio-recorder и по имени видит только его сервис `app`. Контейнер из другого compose он так не найдёт. Сеть `web` это исправляет.

В `/opt/audio-recorder` у сервиса `caddy` в `docker-compose.yml` оставьте свою сеть и добавьте `web`. Без `default` Caddy потеряет доступ к `app`.

```yaml
caddy:
  networks:
    - default
    - web

networks:
  web:
    external: true
```

## 3. Второй сайт в Caddy

В `deploy/Caddyfile.docker` рядом с блоком `{$SITE_ADDRESS}` добавьте блок магазина. Проксируйте контейнер `clothingstore-gateway`, порт `80` внутри Docker, не порт хоста.

```caddyfile
{$SITE_ADDRESS} {
	request_body {
		max_size 200MB
	}
	reverse_proxy app:8080
}

ВАШ-ДОМЕН {
	reverse_proxy clothingstore-gateway:80
}
```

Перечитайте конфиг, не останавливая audio-recorder:

```bash
cd /opt/audio-recorder
docker compose --profile https up -d caddy
```

Не проксируйте магазин на `127.0.0.1`. Для процесса внутри контейнера Caddy это он сам, а не сервер и не соседний контейнер.

Не поднимайте второй контейнер Caddy на 80/443.

## 4. Каталог магазина

Положите репозиторий отдельно от audio-recorder, например в `/opt/clothingstore`.

Пароль базы задайте до первого запуска. Образ Postgres применяет `POSTGRES_PASSWORD` только когда том ещё пустой.

```bash
cd /opt/clothingstore
cp .env.example .env
```

В `.env` замените `POSTGRES_PASSWORD`, задайте `ASPNETCORE_ENVIRONMENT=Production` и `AUTH_ALLOWED_ORIGIN=https://ВАШ-ДОМЕН`. Заполните `AUTH_SIGNING_KEY_BASE64` значением из `openssl rand -base64 32` и сохраните ключ между обновлениями. Серверный compose не публикует порты `APP_PORT`, `API_PORT` и `POSTGRES_PORT`.

Поднимите магазин двумя файлами. Флаг `-f` отключает автоматический `docker-compose.override.yml`, иначе Compose попытается занять порт 80.

```bash
cd /opt/clothingstore
docker compose -f docker-compose.yml -f docker-compose.server.yml up -d --build
```

Команда `docker compose up` без этих `-f` на сервере не подходит.

## 5. Проверка

```bash
docker compose -f docker-compose.yml -f docker-compose.server.yml ps
docker inspect clothingstore-gateway --format '{{json .NetworkSettings.Networks}}'
curl -fsS https://ВАШ-ДОМЕН/healthz
curl -fsS https://ВАШ-ДОМЕН/health
```

В сетях контейнера `clothingstore-gateway` должны быть и сеть проекта, и `web`.

| Раздел | URL |
| :--- | :--- |
| Лендинг | `https://ВАШ-ДОМЕН/` |
| Витрина | `https://ВАШ-ДОМЕН/shop` |
| Админка (`admin@store.local` / `secret`) | `https://ВАШ-ДОМЕН/shop/admin` |
| Swagger | `https://ВАШ-ДОМЕН/swagger` |
| Healthcheck API и базы | `https://ВАШ-ДОМЕН/health` |

Домен audio-recorder после этого открывается как раньше.

## Обновление

```bash
cd /opt/clothingstore
git pull
docker compose -f docker-compose.yml -f docker-compose.server.yml up -d --build
```

Caddy перезапускать нужно только если менялся его `Caddyfile`.

## Память

На сервере 7,8 ГиБ. audio-recorder уже держит часть RAM и swap под модели расшифровки. Этот магазин — обычные фронт, API и Postgres, отдельного запаса под модели ему не нужно. Перед запуском можно посмотреть `free -h`.
