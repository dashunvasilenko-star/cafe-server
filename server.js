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
app.use(express.json());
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

// Получение статусов заказов
app.get('/api/v1/order-statuses', async (req, res) => {
  try {
    const result = await app.locals.db.promises.query(
      `SELECT code, title, sort_order AS sortOrder
       FROM order_statuses
       ORDER BY sort_order`
    );

    res.json({ data: result.first });
  } catch (error) {
    sendError(res, 500, 'DATABASE_ERROR', 'Ошибка получения статусов заказов');
  }
});

// Получение статусов позиций заказа
app.get('/api/v1/order-item-statuses', async (req, res) => {
  try {
    const result = await app.locals.db.promises.query(
      `SELECT
        code,
        title,
        readiness_percent AS readinessPercent,
        sort_order AS sortOrder
       FROM order_item_statuses
       ORDER BY sort_order`
    );

    res.json({ data: result.first });
  } catch (error) {
    sendError(
      res,
      500,
      'DATABASE_ERROR',
      'Ошибка получения статусов позиций заказа'
    );
  }
});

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

// Получение одного блюда по ID
app.get('/api/v1/dishes/:dishId', async (req, res) => {
  try {
    const { dishId } = req.params;

    const result = await app.locals.db.promises.query(
      `SELECT
        id,
        category_code AS categoryCode,
        name,
        description,
        price,
        weight_grams AS weightGrams,
        is_available AS isAvailable
      FROM dishes
      WHERE id = ?`,
      [dishId]
    );

    if (result.first.length === 0) {
      return sendError(res, 404, 'RESOURCE_NOT_FOUND', 'Блюдо не найдено');
    }

    res.json({ data: result.first[0] });
  } catch (error) {
    sendError(res, 500, 'DATABASE_ERROR', 'Ошибка получения блюда');
  }
});

// Создание нового блюда
app.post('/api/v1/dishes', requireRole('ADMIN'), async (req, res) => {
  try {
    const {
      categoryCode,
      name,
      description,
      price,
      weightGrams,
      isAvailable
    } = req.body;

    if (
      !categoryCode ||
      !name ||
      price === undefined ||
      weightGrams === undefined
    ) {
      return sendError(
        res,
        400,
        'VALIDATION_ERROR',
        'Необходимо заполнить обязательные поля'
      );
    }

    const category = await app.locals.db.promises.query(
      'SELECT code FROM dish_categories WHERE code = ?',
      [categoryCode]
    );

    if (category.first.length === 0) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Неизвестная категория');
    }

    const id = require('crypto').randomUUID();

    await app.locals.db.promises.query(
      `INSERT INTO dishes
        (id, category_code, name, description, price, weight_grams, is_available)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        categoryCode,
        name,
        description || null,
        price,
        weightGrams,
        isAvailable === undefined ? true : isAvailable
      ]
    );

    res.status(201).json({
      data: {
        id,
        categoryCode,
        name,
        description: description || null,
        price,
        weightGrams,
        isAvailable: isAvailable === undefined ? true : isAvailable
      }
    });
  } catch (error) {
    sendError(res, 500, 'DATABASE_ERROR', 'Ошибка создания блюда');
  }
});

// Изменение блюда
app.patch('/api/v1/dishes/:dishId', requireRole('ADMIN'), async (req, res) => {
  try {
    const { dishId } = req.params;
    const {
      categoryCode,
      name,
      description,
      price,
      weightGrams,
      isAvailable
    } = req.body;

    const current = await app.locals.db.promises.query(
      'SELECT id FROM dishes WHERE id = ?',
      [dishId]
    );

    if (current.first.length === 0) {
      return sendError(res, 404, 'RESOURCE_NOT_FOUND', 'Блюдо не найдено');
    }

    if (categoryCode !== undefined) {
      const category = await app.locals.db.promises.query(
        'SELECT code FROM dish_categories WHERE code = ?',
        [categoryCode]
      );

      if (category.first.length === 0) {
        return sendError(res, 400, 'VALIDATION_ERROR', 'Неизвестная категория');
      }
    }

    await app.locals.db.promises.query(
      `UPDATE dishes
       SET
         category_code = COALESCE(?, category_code),
         name = COALESCE(?, name),
         description = COALESCE(?, description),
         price = COALESCE(?, price),
         weight_grams = COALESCE(?, weight_grams),
         is_available = COALESCE(?, is_available),
         updated_at = SYSDATETIMEOFFSET()
       WHERE id = ?`,
      [
        categoryCode ?? null,
        name ?? null,
        description ?? null,
        price ?? null,
        weightGrams ?? null,
        isAvailable ?? null,
        dishId
      ]
    );

    const updated = await app.locals.db.promises.query(
      `SELECT
        id,
        category_code AS categoryCode,
        name,
        description,
        price,
        weight_grams AS weightGrams,
        is_available AS isAvailable
       FROM dishes
       WHERE id = ?`,
      [dishId]
    );

    res.json({ data: updated.first[0] });
  } catch (error) {
    sendError(res, 500, 'DATABASE_ERROR', 'Ошибка изменения блюда');
  }
});

// Удаление блюда
app.delete('/api/v1/dishes/:dishId', requireRole('ADMIN'), async (req, res) => {
  try {
    const { dishId } = req.params;

    const current = await app.locals.db.promises.query(
      'SELECT id FROM dishes WHERE id = ?',
      [dishId]
    );

    if (current.first.length === 0) {
      return sendError(res, 404, 'RESOURCE_NOT_FOUND', 'Блюдо не найдено');
    }

    const used = await app.locals.db.promises.query(
      'SELECT id FROM order_items WHERE dish_id = ?',
      [dishId]
    );

    if (used.first.length > 0) {
      return sendError(
        res,
        409,
        'VALIDATION_ERROR',
        'Нельзя удалить блюдо, которое уже добавлено в заказы'
      );
    }

    await app.locals.db.promises.query(
      'DELETE FROM dishes WHERE id = ?',
      [dishId]
    );

    res.status(204).send();
  } catch (error) {
    sendError(res, 500, 'DATABASE_ERROR', 'Ошибка удаления блюда');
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

// Получение одного заказа по ID
app.get('/api/v1/orders/:orderId', async (req, res) => {
  try {
    const { orderId } = req.params;

    const result = await app.locals.db.promises.query(
      `SELECT
        id,
        order_number AS orderNumber,
        account_id AS accountId,
        table_number AS tableNumber,
        status_code AS statusCode,
        planned_serve_time AS plannedServeTime,
        actual_serve_time AS actualServeTime
       FROM orders
       WHERE id = ?`,
      [orderId]
    );

    if (result.first.length === 0) {
      return sendError(res, 404, 'RESOURCE_NOT_FOUND', 'Заказ не найден');
    }

    res.json({ data: result.first[0] });
  } catch (error) {
    sendError(res, 500, 'DATABASE_ERROR', 'Ошибка получения заказа');
  }
});

// Создание нового заказа
app.post('/api/v1/orders', requireRole('OPERATOR', 'ADMIN'), async (req, res) => {
  try {
    const {
      orderNumber,
      accountId,
      tableNumber,
      statusCode,
      plannedServeTime
    } = req.body;

    if (!orderNumber || !tableNumber || !statusCode || !plannedServeTime) {
      return sendError(
        res,
        400,
        'VALIDATION_ERROR',
        'Необходимо заполнить обязательные поля'
      );
    }

    const status = await app.locals.db.promises.query(
      'SELECT code FROM order_statuses WHERE code = ?',
      [statusCode]
    );

    if (status.first.length === 0) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Неизвестный статус заказа');
    }

    const id = require('crypto').randomUUID();

    await app.locals.db.promises.query(
      `INSERT INTO orders
        (id, order_number, account_id, table_number, status_code, planned_serve_time)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        id,
        orderNumber,
        accountId || null,
        tableNumber,
        statusCode,
        plannedServeTime
      ]
    );

    res.status(201).json({
      data: {
        id,
        orderNumber,
        accountId: accountId || null,
        tableNumber,
        statusCode,
        plannedServeTime,
        actualServeTime: null
      }
    });
  } catch (error) {
    sendError(res, 500, 'DATABASE_ERROR', 'Ошибка создания заказа');
  }
});

// Изменение заказа
app.patch('/api/v1/orders/:orderId', requireRole('OPERATOR', 'ADMIN'), async (req, res) => {
  try {
    const { orderId } = req.params;
    const {
      tableNumber,
      statusCode,
      plannedServeTime,
      actualServeTime
    } = req.body;

    const current = await app.locals.db.promises.query(
      'SELECT id FROM orders WHERE id = ?',
      [orderId]
    );

    if (current.first.length === 0) {
      return sendError(res, 404, 'RESOURCE_NOT_FOUND', 'Заказ не найден');
    }

    if (statusCode !== undefined) {
      const status = await app.locals.db.promises.query(
        'SELECT code FROM order_statuses WHERE code = ?',
        [statusCode]
      );

      if (status.first.length === 0) {
        return sendError(res, 400, 'VALIDATION_ERROR', 'Неизвестный статус заказа');
      }
    }

    await app.locals.db.promises.query(
      `UPDATE orders
       SET
         table_number = COALESCE(?, table_number),
         status_code = COALESCE(?, status_code),
         planned_serve_time = COALESCE(?, planned_serve_time),
         actual_serve_time = COALESCE(?, actual_serve_time),
         updated_at = SYSDATETIMEOFFSET()
       WHERE id = ?`,
      [
        tableNumber ?? null,
        statusCode ?? null,
        plannedServeTime ?? null,
        actualServeTime ?? null,
        orderId
      ]
    );

    const updated = await app.locals.db.promises.query(
      `SELECT
        id,
        order_number AS orderNumber,
        account_id AS accountId,
        table_number AS tableNumber,
        status_code AS statusCode,
        planned_serve_time AS plannedServeTime,
        actual_serve_time AS actualServeTime
       FROM orders
       WHERE id = ?`,
      [orderId]
    );

    res.json({ data: updated.first[0] });
  } catch (error) {
    sendError(res, 500, 'DATABASE_ERROR', 'Ошибка изменения заказа');
  }
});

// Удаление заказа
app.delete('/api/v1/orders/:orderId', requireRole('ADMIN'), async (req, res) => {
  try {
    const { orderId } = req.params;

    const current = await app.locals.db.promises.query(
      'SELECT id FROM orders WHERE id = ?',
      [orderId]
    );

    if (current.first.length === 0) {
      return sendError(res, 404, 'RESOURCE_NOT_FOUND', 'Заказ не найден');
    }

    await app.locals.db.promises.query(
      'DELETE FROM orders WHERE id = ?',
      [orderId]
    );

    res.status(204).send();
  } catch (error) {
    sendError(res, 500, 'DATABASE_ERROR', 'Ошибка удаления заказа');
  }
});

// Добавление позиции в заказ
app.post('/api/v1/orders/:orderId/items', requireRole('OPERATOR', 'ADMIN'), async (req, res) => {
  try {
    const { orderId } = req.params;
    const { dishId, quantity } = req.body;

    if (!dishId || !Number.isInteger(quantity) || quantity <= 0) {
      return sendError(
        res,
        400,
        'VALIDATION_ERROR',
        'Необходимо указать блюдо и положительное целое количество'
      );
    }

    const order = await app.locals.db.promises.query(
      'SELECT id FROM orders WHERE id = ?',
      [orderId]
    );

    if (order.first.length === 0) {
      return sendError(res, 404, 'RESOURCE_NOT_FOUND', 'Заказ не найден');
    }

    const dish = await app.locals.db.promises.query(
      `SELECT id, price, is_available AS isAvailable
       FROM dishes
       WHERE id = ?`,
      [dishId]
    );

    if (dish.first.length === 0) {
      return sendError(res, 404, 'RESOURCE_NOT_FOUND', 'Блюдо не найдено');
    }

    if (!dish.first[0].isAvailable) {
      return sendError(res, 409, 'DISH_UNAVAILABLE', 'Блюдо временно недоступно');
    }

    const id = require('crypto').randomUUID();

    await app.locals.db.promises.query(
      `INSERT INTO order_items
        (id, order_id, dish_id, quantity, unit_price, status_code)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        id,
        orderId,
        dishId,
        quantity,
        dish.first[0].price,
        'NEW'
      ]
    );

    res.status(201).json({
      data: {
        id,
        orderId,
        dishId,
        quantity,
        unitPrice: dish.first[0].price,
        statusCode: 'NEW'
      }
    });
  } catch (error) {
    sendError(res, 500, 'DATABASE_ERROR', 'Ошибка добавления позиции в заказ');
  }
});

// Изменение позиции заказа
app.patch('/api/v1/orders/:orderId/items/:itemId', requireRole('OPERATOR', 'ADMIN'), async (req, res) => {
  try {
    const { orderId, itemId } = req.params;
    const { quantity, statusCode } = req.body;

    if (
      quantity !== undefined &&
      (!Number.isInteger(quantity) || quantity <= 0)
    ) {
      return sendError(
        res,
        400,
        'VALIDATION_ERROR',
        'Количество должно быть положительным целым числом'
      );
    }

    const current = await app.locals.db.promises.query(
      'SELECT id FROM order_items WHERE id = ? AND order_id = ?',
      [itemId, orderId]
    );

    if (current.first.length === 0) {
      return sendError(res, 404, 'RESOURCE_NOT_FOUND', 'Позиция заказа не найдена');
    }

    if (statusCode !== undefined) {
      const status = await app.locals.db.promises.query(
        'SELECT code FROM order_item_statuses WHERE code = ?',
        [statusCode]
      );

      if (status.first.length === 0) {
        return sendError(res, 400, 'VALIDATION_ERROR', 'Неизвестный статус позиции');
      }
    }

    await app.locals.db.promises.query(
      `UPDATE order_items
       SET
         quantity = COALESCE(?, quantity),
         status_code = COALESCE(?, status_code),
         updated_at = SYSDATETIMEOFFSET()
       WHERE id = ? AND order_id = ?`,
      [
        quantity ?? null,
        statusCode ?? null,
        itemId,
        orderId
      ]
    );

    const updated = await app.locals.db.promises.query(
      `SELECT
        id,
        order_id AS orderId,
        dish_id AS dishId,
        quantity,
        unit_price AS unitPrice,
        status_code AS statusCode
       FROM order_items
       WHERE id = ? AND order_id = ?`,
      [itemId, orderId]
    );

    res.json({ data: updated.first[0] });
  } catch (error) {
    sendError(res, 500, 'DATABASE_ERROR', 'Ошибка изменения позиции заказа');
  }
});

// Удаление позиции из заказа
app.delete('/api/v1/orders/:orderId/items/:itemId', requireRole('ADMIN'), async (req, res) => {
  try {
    const { orderId, itemId } = req.params;

    const current = await app.locals.db.promises.query(
      'SELECT id FROM order_items WHERE id = ? AND order_id = ?',
      [itemId, orderId]
    );

    if (current.first.length === 0) {
      return sendError(res, 404, 'RESOURCE_NOT_FOUND', 'Позиция заказа не найдена');
    }

    await app.locals.db.promises.query(
      'DELETE FROM order_items WHERE id = ? AND order_id = ?',
      [itemId, orderId]
    );

    res.status(204).send();
  } catch (error) {
    sendError(res, 500, 'DATABASE_ERROR', 'Ошибка удаления позиции заказа');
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

// Получение списка операторов
app.get('/api/v1/operators', requireRole('ADMIN'), async (req, res) => {
  try {
    const result = await app.locals.db.promises.query(
      `SELECT
        id,
        email,
        full_name AS fullName,
        role,
        is_blocked AS isBlocked
       FROM accounts
       WHERE role = 'OPERATOR'
       ORDER BY full_name`
    );

    res.json({ data: result.first });
  } catch (error) {
    sendError(res, 500, 'DATABASE_ERROR', 'Ошибка получения списка операторов');
  }
});

// Создание учетной записи оператора
app.post('/api/v1/operators', requireRole('ADMIN'), async (req, res) => {
  try {
    const { email, password, fullName } = req.body;

    if (!email || !password || !fullName) {
      return sendError(
        res,
        400,
        'VALIDATION_ERROR',
        'Необходимо заполнить email, password и fullName'
      );
    }

    const existing = await app.locals.db.promises.query(
      'SELECT id FROM accounts WHERE email = ?',
      [email]
    );

    if (existing.first.length > 0) {
      return sendError(
        res,
        409,
        'EMAIL_ALREADY_EXISTS',
        'Пользователь с таким email уже существует'
      );
    }

    const bcrypt = require('bcrypt');
    const id = require('crypto').randomUUID();
    const passwordHash = await bcrypt.hash(password, 10);

    await app.locals.db.promises.query(
      `INSERT INTO accounts
        (id, email, password_hash, full_name, role, email_confirmed, is_logged_in, is_blocked)
       VALUES (?, ?, ?, ?, 'OPERATOR', 1, 0, 0)`,
      [id, email, passwordHash, fullName]
    );

    res.status(201).json({
      data: {
        id,
        email,
        role: 'OPERATOR'
      }
    });
  } catch (error) {
    sendError(
      res,
      500,
      'DATABASE_ERROR',
      'Ошибка создания оператора'
    );
  }
});

// Редактирование учетной записи оператора
app.patch('/api/v1/operators/:operatorId', requireRole('ADMIN'), async (req, res) => {
  try {
    const { operatorId } = req.params;
    const { fullName, isBlocked } = req.body;

    if (
      (fullName === undefined && isBlocked === undefined) ||
      (fullName !== undefined && !fullName.trim()) ||
      (isBlocked !== undefined && typeof isBlocked !== 'boolean')
    ) {
      return sendError(
        res,
        400,
        'VALIDATION_ERROR',
        'Переданы некорректные данные'
      );
    }

    const current = await app.locals.db.promises.query(
      `SELECT id FROM accounts
       WHERE id = ? AND role = 'OPERATOR'`,
      [operatorId]
    );

    if (current.first.length === 0) {
      return sendError(
        res,
        404,
        'ACCOUNT_NOT_FOUND',
        'Оператор не найден'
      );
    }

    await app.locals.db.promises.query(
      `UPDATE accounts
       SET
         full_name = COALESCE(?, full_name),
         is_blocked = COALESCE(?, is_blocked),
         updated_at = SYSDATETIMEOFFSET()
       WHERE id = ? AND role = 'OPERATOR'`,
      [
        fullName === undefined ? null : fullName.trim(),
        isBlocked === undefined ? null : isBlocked,
        operatorId
      ]
    );

    const updated = await app.locals.db.promises.query(
      `SELECT
        id,
        email,
        full_name AS fullName,
        role,
        is_blocked AS isBlocked
       FROM accounts
       WHERE id = ?`,
      [operatorId]
    );

    res.json({ data: updated.first[0] });
  } catch (error) {
    sendError(
      res,
      500,
      'DATABASE_ERROR',
      'Ошибка изменения оператора'
    );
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