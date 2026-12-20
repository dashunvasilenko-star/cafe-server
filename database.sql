-- База данных CafeDB для PostgreSQL

-- 1. Категории блюд
CREATE TABLE IF NOT EXISTS dish_categories (
    code VARCHAR(32) PRIMARY KEY,
    title VARCHAR(100) NOT NULL UNIQUE,
    sort_order SMALLINT NOT NULL UNIQUE
);

-- 2. Статусы заказов
CREATE TABLE IF NOT EXISTS order_statuses (
    code VARCHAR(32) PRIMARY KEY,
    title VARCHAR(100) NOT NULL UNIQUE,
    sort_order SMALLINT NOT NULL UNIQUE
);

-- 3. Статусы позиций заказа
CREATE TABLE IF NOT EXISTS order_item_statuses (
    code VARCHAR(32) PRIMARY KEY,
    title VARCHAR(100) NOT NULL UNIQUE,
    readiness_percent SMALLINT NOT NULL
        CHECK (readiness_percent BETWEEN 0 AND 100),
    sort_order SMALLINT NOT NULL UNIQUE
);

-- 4. Учётные записи
CREATE TABLE IF NOT EXISTS accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(320) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    full_name VARCHAR(200) NOT NULL,
    role VARCHAR(16) NOT NULL
        CHECK (role IN ('ADMIN', 'OPERATOR', 'USER')),
    email_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
    is_logged_in BOOLEAN NOT NULL DEFAULT FALSE,
    is_blocked BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 5. Блюда
CREATE TABLE IF NOT EXISTS dishes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_code VARCHAR(32) NOT NULL,
    name VARCHAR(150) NOT NULL UNIQUE,
    description TEXT,
    price DECIMAL(10,2) NOT NULL CHECK (price > 0),
    weight_grams INT NOT NULL CHECK (weight_grams > 0),
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_dishes_categories
        FOREIGN KEY (category_code) REFERENCES dish_categories(code)
);

-- 6. Заказы
CREATE TABLE IF NOT EXISTS orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number VARCHAR(20) NOT NULL UNIQUE,
    account_id UUID,
    table_number SMALLINT NOT NULL CHECK (table_number > 0),
    status_code VARCHAR(32) NOT NULL,
    planned_serve_time TIMESTAMPTZ NOT NULL,
    actual_serve_time TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_orders_accounts
        FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_orders_statuses
        FOREIGN KEY (status_code) REFERENCES order_statuses(code)
);

-- 7. Позиции заказов
CREATE TABLE IF NOT EXISTS order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL,
    dish_id UUID NOT NULL,
    quantity INT NOT NULL CHECK (quantity > 0),
    unit_price DECIMAL(10,2) NOT NULL CHECK (unit_price > 0),
    status_code VARCHAR(32) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_order_items_orders
        FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    CONSTRAINT fk_order_items_dishes
        FOREIGN KEY (dish_id) REFERENCES dishes(id),
    CONSTRAINT fk_order_items_statuses
        FOREIGN KEY (status_code) REFERENCES order_item_statuses(code)
);

-- Категории блюд
INSERT INTO dish_categories (code, title, sort_order) VALUES
    ('HOT_DISHES', 'Горячие блюда', 1),
    ('SOUPS', 'Супы', 2),
    ('SALADS', 'Салаты', 3),
    ('DESSERTS', 'Десерты', 4),
    ('DRINKS', 'Напитки', 5)
ON CONFLICT DO NOTHING;

-- Статусы заказов
INSERT INTO order_statuses (code, title, sort_order) VALUES
    ('NEW', 'Новый', 1),
    ('COOKING', 'Готовится', 2),
    ('SERVED', 'Подан', 3)
ON CONFLICT DO NOTHING;

-- Статусы позиций заказа
INSERT INTO order_item_statuses (code, title, readiness_percent, sort_order) VALUES
    ('QUEUED', 'В очереди', 0, 1),
    ('PREPARING_INGREDIENTS', 'Подготовка ингредиентов', 25, 2),
    ('COOKING', 'Приготовление', 50, 3),
    ('PLATING', 'Сервировка', 75, 4),
    ('READY', 'Готово', 100, 5)
ON CONFLICT DO NOTHING;

-- Блюда
INSERT INTO dishes
    (id, category_code, name, price, weight_grams, is_available)
VALUES
    ('44444444-4444-4444-8444-444444444401', 'SOUPS', 'Борщ домашний', 12.50, 350, TRUE),
    ('44444444-4444-4444-8444-444444444402', 'HOT_DISHES', 'Стейк из лосося', 28.00, 240, TRUE),
    ('44444444-4444-4444-8444-444444444403', 'SALADS', 'Салат Цезарь', 16.50, 220, TRUE),
    ('44444444-4444-4444-8444-444444444404', 'DRINKS', 'Капучино', 6.50, 250, TRUE),
    ('44444444-4444-4444-8444-444444444405', 'DESSERTS', 'Чизкейк', 11.00, 150, FALSE)
ON CONFLICT DO NOTHING;

-- Тестовые учётные записи
INSERT INTO accounts
    (id, email, password_hash, full_name, role,
     email_confirmed, is_logged_in, is_blocked)
VALUES
    ('58bff9e4-72ee-45b1-899a-6602552baf44',
     'admin@cafe.local',
     '$2b$10$442GX3BNXH56WWTiXmyu7uu5nzsQvpNoYdJWtGN92Nk9j2VTD1kBG',
     'Администратор кафе', 'ADMIN', TRUE, FALSE, FALSE),
    ('58bff9e4-72ee-45b1-899a-6602552baf45',
     'user@cafe.local',
     '$2b$10$X2U6/N3PGVVyHR0aOhv2COIYUcy5.niaMMOrQKeTqkT9TtFI.emam',
     'Тестовый пользователь', 'USER', TRUE, FALSE, FALSE)
ON CONFLICT DO NOTHING;

-- Демонстрационные заказы
INSERT INTO orders
    (id, order_number, table_number, status_code, planned_serve_time)
VALUES
    ('55555555-5555-4555-8555-555555555501',
     'ORD-1001', 4, 'COOKING', '2026-12-18T18:45:00+03:00'),
    ('55555555-5555-4555-8555-555555555502',
     'ORD-1002', 7, 'SERVED', '2026-12-18T17:30:00+03:00'),
    ('55555555-5555-4555-8555-555555555503',
     'ORD-1003', 2, 'NEW', '2026-12-18T19:00:00+03:00')
ON CONFLICT DO NOTHING;

-- Позиции заказов
INSERT INTO order_items
    (order_id, dish_id, quantity, unit_price, status_code)
SELECT
    o.id,
    d.id,
    v.quantity,
    d.price,
    v.status_code
FROM (VALUES
    ('ORD-1001', 'Стейк из лосося', 1, 'COOKING'),
    ('ORD-1001', 'Салат Цезарь', 1, 'PLATING'),
    ('ORD-1002', 'Борщ домашний', 1, 'READY'),
    ('ORD-1002', 'Капучино', 2, 'READY'),
    ('ORD-1003', 'Борщ домашний', 1, 'QUEUED'),
    ('ORD-1003', 'Салат Цезарь', 1, 'QUEUED')
) AS v(order_number, dish_name, quantity, status_code)
JOIN orders o ON o.order_number = v.order_number
JOIN dishes d ON d.name = v.dish_name
WHERE NOT EXISTS (
    SELECT 1
    FROM order_items oi
    WHERE oi.order_id = o.id
      AND oi.dish_id = d.id
      AND oi.status_code = v.status_code
);

-- Проверка результатов
SELECT * FROM dish_categories ORDER BY sort_order;
SELECT * FROM order_statuses ORDER BY sort_order;
SELECT * FROM order_item_statuses ORDER BY sort_order;
SELECT * FROM dishes ORDER BY name;
SELECT * FROM accounts ORDER BY email;
SELECT * FROM orders ORDER BY order_number;
SELECT * FROM order_items ORDER BY created_at;
