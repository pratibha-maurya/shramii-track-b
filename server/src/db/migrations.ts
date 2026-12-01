/**
 * Database schema, as an ordered list of migrations.
 *
 * SQLite stores the number of migrations already applied in `PRAGMA user_version`.
 * On start-up we run only the ones after that number, so an existing database file
 * is upgraded in place and a new one is built from scratch. Never edit a migration
 * that has shipped: add a new one at the end instead.
 */
export const MIGRATIONS: readonly string[] = [
  // 1: users, orders and payments (the original Track B data).
  `
  CREATE TABLE users (
    id            TEXT PRIMARY KEY,
    name          TEXT NOT NULL,
    email         TEXT NOT NULL UNIQUE,          -- UNIQUE also gives us the index for login lookups
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL CHECK (role IN ('ADMIN', 'AGENT', 'CUSTOMER')),
    created_at    TEXT NOT NULL
  );
  CREATE INDEX idx_users_role ON users (role);

  CREATE TABLE orders (
    id           TEXT PRIMARY KEY,
    customer_id  TEXT NOT NULL REFERENCES users (id),
    agent_id     TEXT REFERENCES users (id),
    item         TEXT NOT NULL,
    address      TEXT NOT NULL,
    amount       INTEGER NOT NULL,               -- paise, never a float
    status       TEXT NOT NULL,
    pickup_lat   REAL NOT NULL,
    pickup_lng   REAL NOT NULL,
    dropoff_lat  REAL NOT NULL,
    dropoff_lng  REAL NOT NULL,
    created_at   TEXT NOT NULL,
    updated_at   TEXT NOT NULL
  );
  -- Each role lists its own orders newest-first: these indexes serve exactly those queries.
  CREATE INDEX idx_orders_customer ON orders (customer_id, created_at);
  CREATE INDEX idx_orders_agent    ON orders (agent_id, created_at);
  CREATE INDEX idx_orders_status   ON orders (status, created_at);

  CREATE TABLE payments (
    id          TEXT PRIMARY KEY,
    order_id    TEXT NOT NULL REFERENCES orders (id),
    provider    TEXT NOT NULL,
    session_id  TEXT NOT NULL UNIQUE,
    amount      INTEGER NOT NULL,
    status      TEXT NOT NULL CHECK (status IN ('PENDING', 'SUCCEEDED', 'FAILED')),
    created_at  TEXT NOT NULL
  );
  CREATE INDEX idx_payments_order ON payments (order_id);
  `,

  // 2: restaurants and their menus.
  `
  CREATE TABLE restaurants (
    id                 TEXT PRIMARY KEY,
    slug               TEXT NOT NULL UNIQUE,     -- used in URLs: /restaurants/<slug>
    name               TEXT NOT NULL,
    description        TEXT NOT NULL,
    cuisines           TEXT NOT NULL,            -- comma-separated, e.g. "Biryani, Mughlai"
    image              TEXT NOT NULL,            -- path to a bundled photo, e.g. /images/food/thali.webp
    area               TEXT NOT NULL,
    address            TEXT NOT NULL,
    city               TEXT NOT NULL,
    lat                REAL NOT NULL,
    lng                REAL NOT NULL,
    rating             REAL NOT NULL,
    rating_count       INTEGER NOT NULL,
    cost_for_two       INTEGER NOT NULL,         -- paise
    delivery_minutes   INTEGER NOT NULL,
    pure_veg           INTEGER NOT NULL DEFAULT 0,
    opens_at           TEXT NOT NULL,            -- 'HH:MM', restaurant local time
    closes_at          TEXT NOT NULL,            -- may be past midnight, e.g. opens 18:00, closes 01:00
    accepting_orders   INTEGER NOT NULL DEFAULT 1,
    created_at         TEXT NOT NULL
  );
  CREATE INDEX idx_restaurants_rating ON restaurants (rating DESC);

  CREATE TABLE menu_items (
    id             TEXT PRIMARY KEY,
    restaurant_id  TEXT NOT NULL REFERENCES restaurants (id) ON DELETE CASCADE,
    name           TEXT NOT NULL,
    description    TEXT NOT NULL,
    category       TEXT NOT NULL,                -- one of the food category slugs (biryani, pizza …)
    section        TEXT NOT NULL,                -- heading on the restaurant's menu, e.g. "Starters"
    price          INTEGER NOT NULL,             -- paise
    is_veg         INTEGER NOT NULL,
    image          TEXT,
    is_available   INTEGER NOT NULL DEFAULT 1,
    is_bestseller  INTEGER NOT NULL DEFAULT 0,
    sort_order     INTEGER NOT NULL DEFAULT 0,
    created_at     TEXT NOT NULL
  );
  CREATE INDEX idx_menu_restaurant ON menu_items (restaurant_id, sort_order);
  CREATE INDEX idx_menu_category   ON menu_items (category);
  `,
];
