# Лабораторная работа №3, вариант 13 — ИС «Кафе»

Сервер на Node.js (Express) и сайт на HTML. Задача варианта 13: клиент отправляет два значения времени
в формате `ЦЦ.ЦЦ.ЦЦ` (плановое и фактическое время подачи заказа), сервер вычисляет полное количество
секунд между ними, выводит результат в консоль и отправляет клиенту.

## Запуск

```bash
npm install
npm start
```

Сайт: http://localhost:3000. Консольный клиент (во втором терминале): `node client.js`.

## Endpoint

`GET /api/v1/serve-time-diff?plannedTime=18.45.00&actualTime=18.52.30`

Успех (200): `{"data":{"plannedTime":"18.45.00","actualTime":"18.52.30","seconds":450,"result":"LATE"}}`

Ошибка (400): `{"error":{"code":"VALIDATION_ERROR","message":"...","details":[{"field":"...","message":"..."}]}}`

Также: `GET /api/v1/dish-categories`, `GET /api/v1/dishes`, `GET /api/v1/orders` (учебные данные из ЛР2).

## Тесты

```bash
npm test
```
