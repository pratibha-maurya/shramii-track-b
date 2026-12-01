import type { SQLInputValue } from 'node:sqlite';
import { likePattern, type Database } from '../db.js';
import { HttpError } from '../http/errors.js';
import type { PublicUser, Role, UserStatus } from '../types.js';

export interface AdminStats {
  ordersLast24h: number;
  revenueLast24h: number; // paise, paid orders only (cancelled ones excluded)
  outForDelivery: number;
  waitingForAgent: number; // READY orders
  pendingOwners: number;
  customers: number;
  restaurants: number;
  hiddenRestaurants: number;
}

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: UserStatus;
  createdAt: string;
  /** Orders placed (customers), delivered/assigned (agents), or received (restaurant owners). */
  orders: number;
}

export interface AdminRestaurantRow {
  id: string;
  slug: string;
  name: string;
  area: string;
  ownerName: string | null;
  listed: boolean;
  acceptingOrders: boolean;
  dishes: number;
  orders: number;
}

export interface Page<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
}

/** Statuses an admin may set, per role. Admin accounts themselves are never changed here. */
const ALLOWED: Record<Exclude<Role, 'ADMIN'>, readonly UserStatus[]> = {
  CUSTOMER: ['ACTIVE', 'BLOCKED'],
  AGENT: ['ACTIVE', 'BLOCKED'],
  VENDOR: ['ACTIVE', 'REJECTED', 'BLOCKED'],
};

/** Everything the admin dashboard reads in bulk. Each list is one SQL query with paging (no query per row). */
export class AdminService {
  constructor(private readonly db: Database) {}

  stats(now: Date): AdminStats {
    const since = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
    const one = (sql: string, ...params: SQLInputValue[]) => (this.db.sql.prepare(sql).get(...params) as { n: number }).n;
    return {
      ordersLast24h: one('SELECT COUNT(*) AS n FROM orders WHERE created_at >= ?', since),
      revenueLast24h: one(
        "SELECT COALESCE(SUM(amount), 0) AS n FROM orders WHERE created_at >= ? AND status NOT IN ('CREATED', 'CANCELLED')",
        since,
      ),
      outForDelivery: one("SELECT COUNT(*) AS n FROM orders WHERE status IN ('ASSIGNED', 'PICKED_UP')"),
      waitingForAgent: one("SELECT COUNT(*) AS n FROM orders WHERE status = 'READY'"),
      pendingOwners: one("SELECT COUNT(*) AS n FROM users WHERE role = 'VENDOR' AND status = 'PENDING'"),
      customers: one("SELECT COUNT(*) AS n FROM users WHERE role = 'CUSTOMER'"),
      restaurants: one('SELECT COUNT(*) AS n FROM restaurants'),
      hiddenRestaurants: one('SELECT COUNT(*) AS n FROM restaurants WHERE listed = 0'),
    };
  }

  /** People of one role, with search, status filter and paging. The order count comes from the same query (a JOIN), not one query per person. */
  listUsers(query: { role: Exclude<Role, 'ADMIN'>; status?: UserStatus; q?: string; page: number; limit: number }): Page<AdminUserRow> {
    const where = ['u.role = :role'];
    const params: Record<string, SQLInputValue> = { role: query.role };
    if (query.status) {
      where.push('u.status = :status');
      params.status = query.status;
    }
    if (query.q) {
      where.push("(u.name LIKE :q ESCAPE '\\' OR u.email LIKE :q ESCAPE '\\')");
      params.q = likePattern(query.q);
    }
    const whereSql = where.join(' AND ');
    // Which orders count for each role: placed by a customer, carried by an agent, received by an owner's restaurant.
    const orderJoin = {
      CUSTOMER: 'LEFT JOIN orders o ON o.customer_id = u.id',
      AGENT: 'LEFT JOIN orders o ON o.agent_id = u.id',
      VENDOR: 'LEFT JOIN restaurants r ON r.owner_id = u.id LEFT JOIN orders o ON o.restaurant_id = r.id',
    }[query.role];

    const { total } = this.db.sql.prepare(`SELECT COUNT(*) AS total FROM users u WHERE ${whereSql}`).get(params) as { total: number };
    const rows = this.db.sql
      .prepare(
        `SELECT u.id, u.name, u.email, u.role, u.status, u.created_at AS createdAt, COUNT(o.id) AS orders
         FROM users u ${orderJoin}
         WHERE ${whereSql}
         GROUP BY u.id
         ORDER BY u.status = 'PENDING' DESC, u.created_at DESC
         LIMIT :limit OFFSET :offset`,
      )
      .all({ ...params, limit: query.limit, offset: (query.page - 1) * query.limit }) as unknown as AdminUserRow[];
    return { items: rows, page: query.page, limit: query.limit, total };
  }

  setUserStatus(admin: PublicUser, userId: string, status: UserStatus): void {
    if (userId === admin.id) throw new HttpError(400, "You can't change your own account");
    const user = this.db.findUserById(userId);
    if (!user || user.role === 'ADMIN') throw new HttpError(404, 'User not found');
    if (!ALLOWED[user.role].includes(status)) throw new HttpError(400, `A ${user.role.toLowerCase()} can't be set to ${status}`);
    this.db.updateUserStatus(userId, status);
  }

  /** All restaurants (hidden ones too), with owner, dish and order counts, in one query. */
  listRestaurants(query: { q?: string; page: number; limit: number }): Page<AdminRestaurantRow> {
    const params: Record<string, SQLInputValue> = {};
    let whereSql = '';
    if (query.q) {
      whereSql = "WHERE r.name LIKE :q ESCAPE '\\' OR r.area LIKE :q ESCAPE '\\'";
      params.q = likePattern(query.q);
    }
    const { total } = this.db.sql.prepare(`SELECT COUNT(*) AS total FROM restaurants r ${whereSql}`).get(params) as { total: number };
    const rows = this.db.sql
      .prepare(
        `SELECT r.id, r.slug, r.name, r.area, u.name AS ownerName, r.listed, r.accepting_orders AS acceptingOrders,
           (SELECT COUNT(*) FROM menu_items m WHERE m.restaurant_id = r.id) AS dishes,
           (SELECT COUNT(*) FROM orders o WHERE o.restaurant_id = r.id) AS orders
         FROM restaurants r LEFT JOIN users u ON u.id = r.owner_id
         ${whereSql}
         ORDER BY r.listed ASC, r.name
         LIMIT :limit OFFSET :offset`,
      )
      .all({ ...params, limit: query.limit, offset: (query.page - 1) * query.limit }) as unknown as (Omit<AdminRestaurantRow, 'listed' | 'acceptingOrders'> & {
      listed: number;
      acceptingOrders: number;
    })[];
    return { items: rows.map((r) => ({ ...r, listed: r.listed === 1, acceptingOrders: r.acceptingOrders === 1 })), page: query.page, limit: query.limit, total };
  }

  /** Hide/show on the site, or pause/resume orders, for any restaurant. */
  updateRestaurant(id: string, changes: { listed?: boolean; acceptingOrders?: boolean }): void {
    const exists = this.db.sql.prepare('SELECT 1 FROM restaurants WHERE id = ?').get(id);
    if (!exists) throw new HttpError(404, 'Restaurant not found');
    if (changes.listed !== undefined) this.db.sql.prepare('UPDATE restaurants SET listed = ? WHERE id = ?').run(changes.listed ? 1 : 0, id);
    if (changes.acceptingOrders !== undefined) {
      this.db.sql.prepare('UPDATE restaurants SET accepting_orders = ? WHERE id = ?').run(changes.acceptingOrders ? 1 : 0, id);
    }
  }
}
