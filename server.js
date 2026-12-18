const express = require('express');
const path = require('path');
const { connectDB } = require('./db');
const { secondsBetween, compareServe } = require('./timeDiff');
const { dishCategories, dishes, orders } = require('./data');
const swaggerUi = require('swagger-ui-express');
const YAML = require('yamljs');

const app = express();
const PORT = process.env.PORT || 3000;

const apiDocument = YAML.load(
  path.join(__dirname, 'openapi.yaml')
);

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(apiDocument));

app.use(express.static(path.join(__dirname, 'public')));
app.use('/api/v1', rateLimit);

function sendError(res, status, code, message, details) {
  const error = { code, message };
  if (details) error.details = details;
  res.status(status).json({ error });
}

 // Middleware проверки прав доступа
function requireRole(...allowedRoles) {
  return async (req, res, next) => {
    try {
      const userId = req.headers['x-user-id'];

      if (!userId) {
        return sendError(res, 401, 'UNAUTHORIZED', 'Необходимо войти в систему');
      }

      const result = await app.locals.db.promises.query(
        `SELECT id, role, is_blocked
         FROM accounts
         WHERE id = ?`,
        [userId]
      );

      if (result.first.length === 0) {
        return sendError(res, 401, 'UNAUTHORIZED', 'Пользователь не найден');
      }

      const user = result.first[0];

      if (user.is_blocked) {
        return sendError(res, 403, 'FORBIDDEN', 'Учётная запись заблокирована');
      }

      if (!allowedRoles.includes(user.role)) {
        return sendError(res, 403, 'FORBIDDEN', 'Недостаточно прав доступа');
      }

      req.user = user;
      next();

    } catch (error) {
      sendError(res, 500, 'DATABASE_ERROR', 'Ошибка проверки прав доступа');
    }
  };
}

// Middleware ограничения частоты запросов
const requestCounts = new Map();

function rateLimit(req, res, next) {
  const ip = req.ip;
  const now = Date.now();
  const windowMs = 60 * 1000;
  const maxRequests = 10;

  let userRequests = requestCounts.get(ip);

  if (!userRequests || now - userRequests.startTime >= windowMs) {
    userRequests = {
      startTime: now,
      count: 0
    };
  }

  userRequests.count++;
  requestCounts.set(ip, userRequests);

  console.log(`IP: ${ip}, запрос №${userRequests.count}`);

  if (userRequests.count > maxRequests) {
    return sendError(
      res,
      429,
      'TOO_MANY_REQUESTS',
      'Превышено допустимое количество запросов'
    );
  }

  next();
}

app.get('/api/v1/dish-categories', async (req, res) => {
  try {
    const result = await app.locals.db.promises.query(
      'SELECT code, title, sort_order AS sortOrder FROM dish_categories ORDER BY sort_order'
    );

    res.json({ data: result.first });
  } catch (error) {
    sendError(res, 500, 'DATABASE_ERROR', 'Ошибка получения категорий');
  }
});

app.get('/api/v1/dishes', async (req, res) => {
  try {
    const { categoryCode } = req.query;

    if (categoryCode !== undefined) {
      const category = await app.locals.db.promises.query(
        'SELECT code FROM dish_categories WHERE code = ?',
        [categoryCode]
      );

      if (category.first.length === 0) {
        return sendError(res, 400, 'VALIDATION_ERROR', 'Переданные данные не прошли проверку', [
          { field: 'categoryCode', message: 'Неизвестная категория' },
        ]);
      }
    }

    let query = `
      SELECT id, category_code AS categoryCode, name, description,
             price, weight_grams AS weightGrams, is_available AS isAvailable
      FROM dishes
    `;

    const params = [];

    if (categoryCode !== undefined) {
      query += ' WHERE category_code = ?';
      params.push(categoryCode);
    }

    query += ' ORDER BY name';

    const result = await app.locals.db.promises.query(query, params);

    res.json({ data: result.first });
  } catch (error) {
    sendError(res, 500, 'DATABASE_ERROR', 'Ошибка получения блюд');
  }
});

app.get('/api/v1/orders', async (req, res) => {
  try {
    const result = await app.locals.db.promises.query(`
      SELECT
        id,
        order_number AS orderNumber,
        account_id AS accountId,
        table_number AS tableNumber,
        status_code AS statusCode,
        planned_serve_time AS plannedServeTime,
        actual_serve_time AS actualServeTime
      FROM orders
      ORDER BY created_at DESC
    `);

    res.json({ data: result.first });
  } catch (error) {
    sendError(res, 500, 'DATABASE_ERROR', 'Ошибка получения заказов');
  }
});

// Позиции заказов из SQL Server
app.get('/api/v1/order-items', async (req, res) => {
  try {
    const result = await app.locals.db.promises.query(`
      SELECT
        id,
        order_id AS orderId,
        dish_id AS dishId,
        quantity,
        unit_price AS unitPrice,
        status_code AS statusCode
      FROM order_items
      ORDER BY created_at
    `);

    res.json({ data: result.first });
  } catch (error) {
    sendError(res, 500, 'DATABASE_ERROR', 'Ошибка получения позиций заказов');
  }
});

// Проверка прав администратора
app.get('/api/v1/admin/check', requireRole('ADMIN'), (req, res) => {
  res.json({
    data: {
      message: 'Доступ разрешён',
      role: req.user.role
    }
  });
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
  connectDB()
    .then((connection) => {
      app.locals.db = connection;

      app.listen(PORT, () => {
        console.log(`Сервер «Кафе» запущен: http://localhost:${PORT}`);
      });
    })
    .catch((error) => {
      console.error('Не удалось запустить сервер:', error.message);
    });
}

module.exports = app;