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

  // 3: delivery addresses, the cart, and food orders (which restaurant, which dishes, the bill).
  `
  CREATE TABLE addresses (
    id          TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    label       TEXT NOT NULL,                   -- "Home", "Work" …
    line1       TEXT NOT NULL,                   -- flat / house, street
    landmark    TEXT,
    city        TEXT NOT NULL,
    lat         REAL NOT NULL,                   -- the exact drop-off point the customer pinned on the map
    lng         REAL NOT NULL,
    created_at  TEXT NOT NULL
  );
  CREATE INDEX idx_addresses_user ON addresses (user_id, created_at);

  -- One row per dish in a customer's cart. The cart's restaurant is the restaurant of these dishes.
  CREATE TABLE cart_items (
    customer_id   TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    menu_item_id  TEXT NOT NULL REFERENCES menu_items (id) ON DELETE CASCADE,
    quantity      INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 20),
    added_at      TEXT NOT NULL,
    PRIMARY KEY (customer_id, menu_item_id)
  );

  ALTER TABLE orders ADD COLUMN restaurant_id TEXT REFERENCES restaurants (id);
  ALTER TABLE orders ADD COLUMN subtotal INTEGER;       -- paise, dishes only
  ALTER TABLE orders ADD COLUMN delivery_fee INTEGER;   -- paise
  CREATE INDEX idx_orders_restaurant ON orders (restaurant_id, created_at);

  -- What was ordered, copied from the menu at checkout: a later price change must not change old orders.
  CREATE TABLE order_items (
    id            TEXT PRIMARY KEY,
    order_id      TEXT NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
    menu_item_id  TEXT,
    name          TEXT NOT NULL,
    price         INTEGER NOT NULL,
    quantity      INTEGER NOT NULL,
    is_veg        INTEGER NOT NULL
  );
  CREATE INDEX idx_order_items_order ON order_items (order_id);
  `,

  // 4: restaurant owners (VENDOR role), account status for approval/blocking, restaurant ownership,
  //    and what the kitchen flow needs (why an order was cancelled, when a payment was refunded).
  //    SQLite can't change a CHECK rule in place, so users is rebuilt: new table, copy, drop, rename.
  `
  CREATE TABLE users_new (
    id            TEXT PRIMARY KEY,
    name          TEXT NOT NULL,
    email         TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL CHECK (role IN ('ADMIN', 'AGENT', 'CUSTOMER', 'VENDOR')),
    status        TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PENDING', 'REJECTED', 'BLOCKED')),
    created_at    TEXT NOT NULL
  );
  INSERT INTO users_new (id, name, email, password_hash, role, created_at)
    SELECT id, name, email, password_hash, role, created_at FROM users;
  DROP TABLE users;
  ALTER TABLE users_new RENAME TO users;
  CREATE INDEX idx_users_role ON users (role, status);

  ALTER TABLE restaurants ADD COLUMN owner_id TEXT REFERENCES users (id);
  CREATE UNIQUE INDEX idx_restaurants_owner ON restaurants (owner_id) WHERE owner_id IS NOT NULL; -- one restaurant per owner

  ALTER TABLE orders ADD COLUMN cancel_reason TEXT;
  ALTER TABLE payments ADD COLUMN refunded_at TEXT;
  `,

  // 5: admins can hide a restaurant from the site (e.g. a complaint) without deleting it or its orders.
  `
  ALTER TABLE restaurants ADD COLUMN listed INTEGER NOT NULL DEFAULT 1;
  `,
];
