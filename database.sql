IF DB_ID(N'CafeDB') IS NULL
BEGIN
    CREATE DATABASE CafeDB;
END;
GO

USE CafeDB;
GO

-- 1. Категории блюд
IF OBJECT_ID('dbo.dish_categories', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.dish_categories (
        code VARCHAR(32) NOT NULL,
        title VARCHAR(100) NOT NULL,
        sort_order SMALLINT NOT NULL,

        CONSTRAINT PK_dish_categories PRIMARY KEY (code),
        CONSTRAINT UQ_dish_categories_sort UNIQUE (sort_order),
        CONSTRAINT UQ_dish_categories_title UNIQUE (title)
    );
END;


-- 2. Статусы заказов
IF OBJECT_ID('dbo.order_statuses', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.order_statuses (
        code VARCHAR(32) NOT NULL,
        title VARCHAR(100) NOT NULL,
        sort_order SMALLINT NOT NULL,

        CONSTRAINT PK_order_statuses PRIMARY KEY (code),
        CONSTRAINT UQ_order_statuses_sort UNIQUE (sort_order),
        CONSTRAINT UQ_order_statuses_title UNIQUE (title)
    );
END;


-- 3. Статусы позиций заказа
IF OBJECT_ID('dbo.order_item_statuses', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.order_item_statuses (
        code VARCHAR(32) NOT NULL,
        title VARCHAR(100) NOT NULL,
        readiness_percent SMALLINT NOT NULL,
        sort_order SMALLINT NOT NULL,

        CONSTRAINT PK_order_item_statuses PRIMARY KEY (code),
        CONSTRAINT UQ_order_item_statuses_sort UNIQUE (sort_order),
        CONSTRAINT UQ_order_item_statuses_title UNIQUE (title),
        CONSTRAINT CK_order_item_statuses_readiness
            CHECK (readiness_percent BETWEEN 0 AND 100)
    );
END;


-- 4. Учётные записи
IF OBJECT_ID('dbo.accounts', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.accounts (
        id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        email VARCHAR(320) NOT NULL,
        password_hash VARCHAR(MAX) NOT NULL,
        full_name VARCHAR(200) NOT NULL,
        role VARCHAR(16) NOT NULL,
        email_confirmed BIT NOT NULL DEFAULT 0,
        is_logged_in BIT NOT NULL DEFAULT 0,
        is_blocked BIT NOT NULL DEFAULT 0,
        created_at DATETIMEOFFSET(7) NOT NULL DEFAULT SYSDATETIMEOFFSET(),
        updated_at DATETIMEOFFSET(7) NOT NULL DEFAULT SYSDATETIMEOFFSET(),

        CONSTRAINT PK_accounts PRIMARY KEY (id),
        CONSTRAINT UQ_accounts_email UNIQUE (email),
        CONSTRAINT CK_accounts_role
            CHECK (role IN ('ADMIN', 'OPERATOR', 'USER'))
    );
END;


-- 5. Блюда
IF OBJECT_ID('dbo.dishes', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.dishes (
        id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        category_code VARCHAR(32) NOT NULL,
        name VARCHAR(150) NOT NULL,
        description VARCHAR(MAX) NULL,
        price DECIMAL(10,2) NOT NULL,
        weight_grams INT NOT NULL,
        is_available BIT NOT NULL DEFAULT 1,
        created_at DATETIMEOFFSET(7) NOT NULL DEFAULT SYSDATETIMEOFFSET(),
        updated_at DATETIMEOFFSET(7) NOT NULL DEFAULT SYSDATETIMEOFFSET(),

        CONSTRAINT PK_dishes PRIMARY KEY (id),
        CONSTRAINT UQ_dishes_name UNIQUE (name),
        CONSTRAINT CK_dishes_price CHECK (price > 0),
        CONSTRAINT CK_dishes_weight CHECK (weight_grams > 0),

        CONSTRAINT FK_dishes_categories
            FOREIGN KEY (category_code)
            REFERENCES dbo.dish_categories(code)
    );
END;


-- 6. Заказы
IF OBJECT_ID('dbo.orders', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.orders (
        id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        order_number VARCHAR(20) NOT NULL,
        account_id UNIQUEIDENTIFIER NULL,
        table_number SMALLINT NOT NULL,
        status_code VARCHAR(32) NOT NULL,
        planned_serve_time DATETIMEOFFSET(7) NOT NULL,
        actual_serve_time DATETIMEOFFSET(7) NULL,
        created_at DATETIMEOFFSET(7) NOT NULL DEFAULT SYSDATETIMEOFFSET(),
        updated_at DATETIMEOFFSET(7) NOT NULL DEFAULT SYSDATETIMEOFFSET(),

        CONSTRAINT PK_orders PRIMARY KEY (id),
        CONSTRAINT UQ_orders_number UNIQUE (order_number),
        CONSTRAINT CK_orders_table_number CHECK (table_number > 0),

        CONSTRAINT FK_orders_accounts
            FOREIGN KEY (account_id)
            REFERENCES dbo.accounts(id)
            ON DELETE SET NULL,

        CONSTRAINT FK_orders_statuses
            FOREIGN KEY (status_code)
            REFERENCES dbo.order_statuses(code)
    );
END;


-- 7. Позиции заказов
IF OBJECT_ID('dbo.order_items', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.order_items (
        id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        order_id UNIQUEIDENTIFIER NOT NULL,
        dish_id UNIQUEIDENTIFIER NOT NULL,
        quantity INT NOT NULL,
        unit_price DECIMAL(10,2) NOT NULL,
        status_code VARCHAR(32) NOT NULL,
        created_at DATETIMEOFFSET(7) NOT NULL DEFAULT SYSDATETIMEOFFSET(),
        updated_at DATETIMEOFFSET(7) NOT NULL DEFAULT SYSDATETIMEOFFSET(),

        CONSTRAINT PK_order_items PRIMARY KEY (id),
        CONSTRAINT CK_order_items_quantity CHECK (quantity > 0),
        CONSTRAINT CK_order_items_unit_price CHECK (unit_price > 0),

        CONSTRAINT FK_order_items_orders
            FOREIGN KEY (order_id)
            REFERENCES dbo.orders(id)
            ON DELETE CASCADE,

        CONSTRAINT FK_order_items_dishes
            FOREIGN KEY (dish_id)
            REFERENCES dbo.dishes(id),

        CONSTRAINT FK_order_items_statuses
            FOREIGN KEY (status_code)
            REFERENCES dbo.order_item_statuses(code)
    );
END;

GO

-- Категории блюд
IF NOT EXISTS (SELECT 1 FROM dbo.dish_categories WHERE code = 'HOT_DISHES')
    INSERT INTO dbo.dish_categories (code, title, sort_order)
    VALUES ('HOT_DISHES', N'Горячие блюда', 1);

IF NOT EXISTS (SELECT 1 FROM dbo.dish_categories WHERE code = 'SOUPS')
    INSERT INTO dbo.dish_categories (code, title, sort_order)
    VALUES ('SOUPS', N'Супы', 2);

IF NOT EXISTS (SELECT 1 FROM dbo.dish_categories WHERE code = 'SALADS')
    INSERT INTO dbo.dish_categories (code, title, sort_order)
    VALUES ('SALADS', N'Салаты', 3);

IF NOT EXISTS (SELECT 1 FROM dbo.dish_categories WHERE code = 'DESSERTS')
    INSERT INTO dbo.dish_categories (code, title, sort_order)
    VALUES ('DESSERTS', N'Десерты', 4);

IF NOT EXISTS (SELECT 1 FROM dbo.dish_categories WHERE code = 'DRINKS')
    INSERT INTO dbo.dish_categories (code, title, sort_order)
    VALUES ('DRINKS', N'Напитки', 5);


-- Статусы заказов
IF NOT EXISTS (SELECT 1 FROM dbo.order_statuses WHERE code = 'NEW')
    INSERT INTO dbo.order_statuses (code, title, sort_order)
    VALUES ('NEW', N'Новый', 1);

IF NOT EXISTS (SELECT 1 FROM dbo.order_statuses WHERE code = 'COOKING')
    INSERT INTO dbo.order_statuses (code, title, sort_order)
    VALUES ('COOKING', N'Готовится', 2);

IF NOT EXISTS (SELECT 1 FROM dbo.order_statuses WHERE code = 'SERVED')
    INSERT INTO dbo.order_statuses (code, title, sort_order)
    VALUES ('SERVED', N'Подан', 3);


-- Статусы позиций заказа
IF NOT EXISTS (SELECT 1 FROM dbo.order_item_statuses WHERE code = 'QUEUED')
    INSERT INTO dbo.order_item_statuses
        (code, title, readiness_percent, sort_order)
    VALUES ('QUEUED', N'В очереди', 0, 1);

IF NOT EXISTS (SELECT 1 FROM dbo.order_item_statuses WHERE code = 'PREPARING_INGREDIENTS')
    INSERT INTO dbo.order_item_statuses
        (code, title, readiness_percent, sort_order)
    VALUES ('PREPARING_INGREDIENTS', N'Подготовка ингредиентов', 25, 2);

IF NOT EXISTS (SELECT 1 FROM dbo.order_item_statuses WHERE code = 'COOKING')
    INSERT INTO dbo.order_item_statuses
        (code, title, readiness_percent, sort_order)
    VALUES ('COOKING', N'Приготовление', 50, 3);

IF NOT EXISTS (SELECT 1 FROM dbo.order_item_statuses WHERE code = 'PLATING')
    INSERT INTO dbo.order_item_statuses
        (code, title, readiness_percent, sort_order)
    VALUES ('PLATING', N'Сервировка', 75, 4);

IF NOT EXISTS (SELECT 1 FROM dbo.order_item_statuses WHERE code = 'READY')
    INSERT INTO dbo.order_item_statuses
        (code, title, readiness_percent, sort_order)
    VALUES ('READY', N'Готово', 100, 5);


-- Блюда
IF NOT EXISTS (SELECT 1 FROM dbo.dishes WHERE name = N'Борщ домашний')
    INSERT INTO dbo.dishes
        (id, category_code, name, price, weight_grams, is_available)
    VALUES
        ('44444444-4444-4444-8444-444444444401',
         'SOUPS', N'Борщ домашний', 12.50, 350, 1);

IF NOT EXISTS (SELECT 1 FROM dbo.dishes WHERE name = N'Стейк из лосося')
    INSERT INTO dbo.dishes
        (id, category_code, name, price, weight_grams, is_available)
    VALUES
        ('44444444-4444-4444-8444-444444444402',
         'HOT_DISHES', N'Стейк из лосося', 28.00, 240, 1);

IF NOT EXISTS (SELECT 1 FROM dbo.dishes WHERE name = N'Салат Цезарь')
    INSERT INTO dbo.dishes
        (id, category_code, name, price, weight_grams, is_available)
    VALUES
        ('44444444-4444-4444-8444-444444444403',
         'SALADS', N'Салат Цезарь', 16.50, 220, 1);

IF NOT EXISTS (SELECT 1 FROM dbo.dishes WHERE name = N'Капучино')
    INSERT INTO dbo.dishes
        (id, category_code, name, price, weight_grams, is_available)
    VALUES
        ('44444444-4444-4444-8444-444444444404',
         'DRINKS', N'Капучино', 6.50, 250, 1);

IF NOT EXISTS (SELECT 1 FROM dbo.dishes WHERE name = N'Чизкейк')
    INSERT INTO dbo.dishes
        (id, category_code, name, price, weight_grams, is_available)
    VALUES
        ('44444444-4444-4444-8444-444444444405',
         'DESSERTS', N'Чизкейк', 11.00, 150, 0);


-- Тестовые учётные записи
IF NOT EXISTS (SELECT 1 FROM dbo.accounts WHERE email = 'admin@cafe.local')
    INSERT INTO dbo.accounts
        (id, email, password_hash, full_name, role,
         email_confirmed, is_logged_in, is_blocked)
    VALUES
        ('58BFF9E4-72EE-45B1-899A-6602552BAF44',
         'admin@cafe.local',
         '$2b$10$442GX3BNXH56WWTiXmyu7uu5nzsQvpNoYdJWtGN92Nk9j2VTD1kBG',
         N'Администратор кафе', 'ADMIN', 1, 0, 0);

IF NOT EXISTS (SELECT 1 FROM dbo.accounts WHERE email = 'user@cafe.local')
    INSERT INTO dbo.accounts
        (id, email, password_hash, full_name, role,
         email_confirmed, is_logged_in, is_blocked)
    VALUES
        (NEWID(), 'user@cafe.local',
         '$2b$10$X2U6/N3PGVVyHR0aOhv2COIYUcy5.niaMMOrQKeTqkT9TtFI.emam',
         N'Тестовый пользователь', 'USER', 1, 0, 0);


-- Демонстрационные заказы
IF NOT EXISTS (SELECT 1 FROM dbo.orders WHERE order_number = 'ORD-1001')
    INSERT INTO dbo.orders
        (id, order_number, table_number, status_code, planned_serve_time)
    VALUES
        ('55555555-5555-4555-8555-555555555501',
         'ORD-1001', 4, 'COOKING', '2026-12-18T18:45:00+03:00');

IF NOT EXISTS (SELECT 1 FROM dbo.orders WHERE order_number = 'ORD-1002')
    INSERT INTO dbo.orders
        (id, order_number, table_number, status_code, planned_serve_time)
    VALUES
        ('55555555-5555-4555-8555-555555555502',
         'ORD-1002', 7, 'SERVED', '2026-12-18T17:30:00+03:00');

IF NOT EXISTS (SELECT 1 FROM dbo.orders WHERE order_number = 'ORD-1003')
    INSERT INTO dbo.orders
        (id, order_number, table_number, status_code, planned_serve_time)
    VALUES
        ('55555555-5555-4555-8555-555555555503',
         'ORD-1003', 2, 'NEW', '2026-12-18T19:00:00+03:00');


-- Позиции заказов
INSERT INTO dbo.order_items
    (id, order_id, dish_id, quantity, unit_price, status_code)
SELECT
    NEWID(), o.id, d.id, v.quantity, d.price, v.status_code
FROM (VALUES
    ('ORD-1001', N'Стейк из лосося', 1, 'COOKING'),
    ('ORD-1001', N'Салат Цезарь', 1, 'PLATING'),
    ('ORD-1002', N'Борщ домашний', 1, 'READY'),
    ('ORD-1002', N'Капучино', 2, 'READY'),
    ('ORD-1003', N'Борщ домашний', 1, 'QUEUED'),
    ('ORD-1003', N'Салат Цезарь', 1, 'QUEUED')
) AS v(order_number, dish_name, quantity, status_code)
JOIN dbo.orders o ON o.order_number = v.order_number
JOIN dbo.dishes d ON d.name = v.dish_name
WHERE NOT EXISTS (
    SELECT 1
    FROM dbo.order_items oi
    WHERE oi.order_id = o.id
      AND oi.dish_id = d.id
      AND oi.status_code = v.status_code
);


-- Проверка результатов
SELECT * FROM dbo.dish_categories;
SELECT * FROM dbo.order_statuses;
SELECT * FROM dbo.order_item_statuses;
SELECT * FROM dbo.dishes;
SELECT * FROM dbo.accounts;
SELECT * FROM dbo.orders;
SELECT * FROM dbo.order_items;
