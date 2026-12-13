const express = require('express');
const path = require('path');
const { secondsBetween, compareServe } = require('./timeDiff');
const { dishCategories, dishes, orders } = require('./data');

const app = express();
const PORT = process.env.PORT || 3000;

// Сайт «Кафе» (HTML-страница)
app.use(express.static(path.join(__dirname, 'public')));

// Формат ответов — как в лабораторной работе №2 (раздел 1.3)
function sendError(res, status, code, message, details) {
  const error = { code, message };
  if (details) error.details = details;
  res.status(status).json({ error });
}

// 9. Категории блюд
app.get('/api/v1/dish-categories', (req, res) => {
  res.json({ data: dishCategories });
});

// 10. Список блюд (фильтр categoryCode)
app.get('/api/v1/dishes', (req, res) => {
  const { categoryCode } = req.query;
  if (categoryCode === undefined) {
    return res.json({ data: dishes });
  }
  if (!dishCategories.some((c) => c.code === categoryCode)) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Переданные данные не прошли проверку', [
      { field: 'categoryCode', message: 'Неизвестная категория' },
    ]);
  }
  res.json({ data: dishes.filter((d) => d.categoryCode === categoryCode) });
});

// Список заказов (учебные данные) с плановым временем подачи
app.get('/api/v1/orders', (req, res) => {
  res.json({ data: orders });
});

// Задача варианта 13:
// GET /api/v1/serve-time-diff?plannedTime=ЦЦ.ЦЦ.ЦЦ&actualTime=ЦЦ.ЦЦ.ЦЦ
app.get('/api/v1/serve-time-diff', (req, res) => {
  const { plannedTime, actualTime } = req.query;

  try {
    const seconds = secondsBetween(plannedTime, actualTime);
    const result = compareServe(plannedTime, actualTime);
    // Вывод результата на экран сервера (в консоль)
    console.log(
      `Плановое: ${plannedTime}, фактическое: ${actualTime}. Прошло секунд: ${seconds} (${result})`
    );
    res.json({ data: { plannedTime, actualTime, seconds, result } });
  } catch (err) {
    console.log(`Ошибка ввода: ${err.message}`);
    sendError(res, 400, 'VALIDATION_ERROR', 'Переданные данные не прошли проверку', [
      { field: err.field, message: err.message },
    ]);
  }
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Сервер «Кафе» запущен: http://localhost:${PORT}`);
  });
}

module.exports = app;
