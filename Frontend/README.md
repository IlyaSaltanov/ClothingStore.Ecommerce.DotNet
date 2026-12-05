# ClothingStore Frontend

- `landing/` — лендинг ClothingStore.
- `web-app/` — витрина и панель администратора на Next.js, React и TypeScript.

## Запуск в Docker

Из корня репозитория запустите весь стек (Nginx gateway, `landing`, `web-app`, .NET `api` и PostgreSQL):

```sh
docker compose up --build
```

После запуска лендинг доступен на `http://localhost`, а витрина и админка — на `http://localhost/shop` и `http://localhost/shop/admin`.

## Локальный запуск (без Docker)

Установите зависимости из папки `Frontend`.

```sh
npm ci
```

Запустите приложения в отдельных терминалах.

```sh
npm run dev:landing
npm run dev:app
```

Лендинг доступен на `http://localhost:3002`, каталог на `http://localhost:3001`, панель администратора на `http://localhost:3001/admin`. Для демо-входа используйте `admin@store.local` и пароль `secret` из Swagger. Сессия действует один час или до перезапуска сервера.

Для других адресов задайте `NEXT_PUBLIC_WEB_APP_URL` в `landing/.env.local` и `NEXT_PUBLIC_LANDING_URL` в `web-app/.env.local`.

## Моковые данные

Экраны и HTTP-маршруты `/api/*` используют один источник данных в `web-app/lib/mock-store.ts`. Моковый API доступен на порту витрины. Записи администратора сохраняются в `web-app/.mock-data/catalog.json` и сразу доступны в каталоге. Чтобы восстановить исходный ассортимент, остановите приложение и удалите этот файл. При необходимости укажите другой путь через `CLOTHING_MOCK_DB`.

В поле фотографии можно указать полный URL. Для локальной проверки подойдёт `http://localhost:3001/images/catalog/nova.webp`.

```sh
npm run typecheck
npm run lint
npm run build
```
