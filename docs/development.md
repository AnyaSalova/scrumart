# Разработка
Node.js 20, npm, Docker Compose v2. Из корня репозитория выполните в PowerShell:
```
npm ci
docker buildx build --platform linux/amd64 --load -t scrumart-dev:local .
'{"services":{"app":{"image":"scrumart-dev:local"}}}' | Set-Content -Encoding ascii dev.json
docker compose -p salovadev -f docker-compose.yml -f dev.json up -d
```
Освободите 8080 до запуска. Откройте http://localhost:8080. После правок повторите сборку и запуск. Для остановки выполните `docker compose -p salovadev -f docker-compose.yml -f dev.json down`.
## Где менять
server.js монтирует маршруты routes/cards.js, data/db.js выполняет запросы, migrations содержит последовательные шаги Knex. Разметка в views, стили в public. Ограничение WIP проверяйте внутри транзакции с блокировкой стадии.
## Изменения
Сообщайте об ошибках в Issues проекта AnyaSalova/scrumart. Приложите версию, шаги, ожидаемый и фактический результат без персональных данных. Согласуйте критерии, создайте от main ветку feature/номер или fix/номер. Один коммит решает одну задачу, сообщение описывает результат. Обновите документацию, пройдите [проверку](testing.md). Откройте Pull Request в main со ссылкой на задачу и результатами. Выпущенные теги и миграции сохраняйте.
