import type { SQLInputValue } from 'node:sqlite';
import { likePattern, type Database } from '../db.js';
import type { MenuItem, RestaurantDetail, RestaurantSummary } from '../types.js';
import { IS_OPEN_SQL } from './openingHours.js';

export const RESTAURANT_SORTS = ['relevance', 'rating', 'delivery_time', 'cost_low', 'cost_high'] as const;
export type RestaurantSort = (typeof RESTAURANT_SORTS)[number];

export interface RestaurantQuery {
  q?: string;
  category?: string;
  vegOnly?: boolean;
  minRating?: number;
  maxDeliveryMinutes?: number;
  openNow?: boolean;
  sort: RestaurantSort;
  limit: number;
  offset: number;
  /** Current local time 'HH:MM', decides "open now". Passed in so tests can fix the clock. */
  now: string;
}

/** Open restaurants always come first; the chosen sort decides the order after that. */
const ORDER_BY: Record<RestaurantSort, string> = {
  relevance: 'is_open DESC, r.rating DESC, r.rating_count DESC',
  rating: 'is_open DESC, r.rating DESC',
  delivery_time: 'is_open DESC, r.delivery_minutes ASC',
  cost_low: 'is_open DESC, r.cost_for_two ASC',
  cost_high: 'is_open DESC, r.cost_for_two DESC',
};

interface RestaurantRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  cuisines: string;
  image: string;
  area: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  rating: number;
  rating_count: number;
  cost_for_two: number;
  delivery_minutes: number;
  pure_veg: number;
  opens_at: string;
  closes_at: string;
  accepting_orders: number;
  listed: number;
  is_open: number;
}

interface MenuItemRow {
  id: string;
  restaurant_id: string;
  name: string;
  description: string;
  category: string;
  section: string;
  price: number;
  is_veg: number;
  image: string | null;
  is_available: number;
  is_bestseller: number;
}

/** A dish found by search, with the restaurant it belongs to. */
export interface DishResult extends MenuItem {
  restaurantSlug: string;
  restaurantName: string;
}

const toSummary = (r: RestaurantRow): RestaurantSummary => ({
  id: r.id,
  slug: r.slug,
  name: r.name,
  cuisines: r.cuisines.split(',').map((c) => c.trim()),
  image: r.image,
  area: r.area,
  city: r.city,
  rating: r.rating,
  ratingCount: r.rating_count,
  costForTwo: r.cost_for_two,
  deliveryMinutes: r.delivery_minutes,
  pureVeg: r.pure_veg === 1,
  opensAt: r.opens_at,
  closesAt: r.closes_at,
  isOpen: r.is_open === 1,
});

const toMenuItem = (r: MenuItemRow): MenuItem => ({
  id: r.id,
  restaurantId: r.restaurant_id,
  name: r.name,
  description: r.description,
  category: r.category,
  section: r.section,
  price: r.price,
  isVeg: r.is_veg === 1,
  image: r.image,
  isAvailable: r.is_available === 1,
  isBestseller: r.is_bestseller === 1,
});

export class CatalogRepository {
  constructor(private readonly db: Database) {}

  /** One page of restaurants matching the filters, plus the total count. All filtering happens in SQL. */
  listRestaurants(query: RestaurantQuery): { items: RestaurantSummary[]; total: number } {
    const where: string[] = [];
    const params: Record<string, SQLInputValue> = {};

    if (query.q) {
      // Match the restaurant's name or cuisines, or any dish on its menu.
      where.push(`(r.name LIKE :q ESCAPE '\\' OR r.cuisines LIKE :q ESCAPE '\\' OR EXISTS (
        SELECT 1 FROM menu_items m WHERE m.restaurant_id = r.id AND m.name LIKE :q ESCAPE '\\'))`);
      params.q = likePattern(query.q);
    }
    if (query.category) {
      where.push('EXISTS (SELECT 1 FROM menu_items m WHERE m.restaurant_id = r.id AND m.category = :category AND m.is_available = 1)');
      params.category = query.category;
    }
    if (query.vegOnly) where.push('r.pure_veg = 1');
    if (query.minRating !== undefined) {
      where.push('r.rating >= :minRating');
      params.minRating = query.minRating;
    }
    if (query.maxDeliveryMinutes !== undefined) {
      where.push('r.delivery_minutes <= :maxDelivery');
      params.maxDelivery = query.maxDeliveryMinutes;
    }
    if (query.openNow) {
      where.push(IS_OPEN_SQL);
      params.now = query.now;
    }

    where.push('r.listed = 1'); // hidden restaurants never appear in the public list
    const whereSql = `WHERE ${where.join(' AND ')}`;
    const { total } = this.db.sql.prepare(`SELECT COUNT(*) AS total FROM restaurants r ${whereSql}`).get(params) as { total: number };
    const rows = this.db.sql
      .prepare(
        `SELECT r.*, ${IS_OPEN_SQL} AS is_open FROM restaurants r ${whereSql}
         ORDER BY ${ORDER_BY[query.sort]} LIMIT :limit OFFSET :offset`,
      )
      .all({ ...params, now: query.now, limit: query.limit, offset: query.offset }) as unknown as RestaurantRow[];
    return { items: rows.map(toSummary), total };
  }

  /** Restaurant page: details plus its whole menu, in two queries (not one per menu item). */
  /** Restaurant page. Hidden restaurants are found only with includeHidden (their owner's dashboard). */
  getRestaurant(slug: string, now: string, includeHidden = false): RestaurantDetail | undefined {
    const row = this.db.sql
      .prepare(`SELECT r.*, ${IS_OPEN_SQL} AS is_open FROM restaurants r WHERE r.slug = :slug${includeHidden ? '' : ' AND r.listed = 1'}`)
      .get({ slug, now }) as RestaurantRow | undefined;
    if (!row) return undefined;
    const menu = this.db.sql
      .prepare('SELECT * FROM menu_items WHERE restaurant_id = :id ORDER BY sort_order, name')
      .all({ id: row.id }) as unknown as MenuItemRow[];
    return {
      ...toSummary(row),
      description: row.description,
      address: row.address,
      location: { lat: row.lat, lng: row.lng },
      acceptingOrders: row.accepting_orders === 1,
      listed: row.listed === 1,
      menu: menu.map(toMenuItem),
    };
  }

  /** Dishes whose name matches the search, best-rated restaurants first. */
  searchDishes(q: string, limit: number): DishResult[] {
    const rows = this.db.sql
      .prepare(
        `SELECT m.*, r.slug AS restaurant_slug, r.name AS restaurant_name
         FROM menu_items m JOIN restaurants r ON r.id = m.restaurant_id
         WHERE m.name LIKE :q ESCAPE '\\' AND m.is_available = 1 AND r.listed = 1
         ORDER BY r.rating DESC, m.is_bestseller DESC LIMIT :limit`,
      )
      .all({ q: likePattern(q), limit }) as unknown as (MenuItemRow & { restaurant_slug: string; restaurant_name: string })[];
    return rows.map((r) => ({ ...toMenuItem(r), restaurantSlug: r.restaurant_slug, restaurantName: r.restaurant_name }));
  }

  /** Category slugs that have at least one available dish, so the homepage never shows an empty category. */
  categoriesInUse(): Set<string> {
    const rows = this.db.sql
      .prepare('SELECT DISTINCT m.category FROM menu_items m JOIN restaurants r ON r.id = m.restaurant_id WHERE m.is_available = 1 AND r.listed = 1')
      .all() as unknown as {
      category: string;
    }[];
    return new Set(rows.map((r) => r.category));
  }
}
