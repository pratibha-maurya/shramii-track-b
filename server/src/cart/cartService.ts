import { IS_OPEN_SQL } from '../catalog/openingHours.js';
import { localNow, type Clock } from '../clock.js';
import type { Database } from '../db.js';
import { HttpError } from '../http/errors.js';
import type { Cart, CartLine } from '../types.js';

export const MAX_QUANTITY = 20;

/** One row per cart line, already joined with its dish and restaurant. */
interface CartRow {
  menu_item_id: string;
  quantity: number;
  name: string;
  price: number;
  is_veg: number;
  image: string | null;
  is_available: number;
  restaurant_id: string;
  restaurant_slug: string;
  restaurant_name: string;
  restaurant_image: string;
  restaurant_area: string;
  restaurant_lat: number;
  restaurant_lng: number;
  restaurant_open: number;
}

type CartWithoutBill = Omit<Cart, 'bill'>;

/**
 * The customer's cart, stored on the server so it survives a refresh and other devices.
 * Rule: a cart holds dishes from one restaurant only, like the big food apps.
 */
export class CartService {
  constructor(
    private readonly db: Database,
    private readonly clock: Clock,
  ) {}

  /** The whole cart in ONE query (cart lines joined with dishes and restaurant), not one query per line. */
  get(customerId: string): CartWithoutBill {
    const rows = this.db.sql
      .prepare(
        `SELECT c.menu_item_id, c.quantity, m.name, m.price, m.is_veg, m.image, m.is_available,
                r.id AS restaurant_id, r.slug AS restaurant_slug, r.name AS restaurant_name, r.image AS restaurant_image,
                r.area AS restaurant_area, r.lat AS restaurant_lat, r.lng AS restaurant_lng, ${IS_OPEN_SQL} AS restaurant_open
         FROM cart_items c
         JOIN menu_items m ON m.id = c.menu_item_id
         JOIN restaurants r ON r.id = m.restaurant_id
         WHERE c.customer_id = :customerId
         ORDER BY c.added_at`,
      )
      .all({ customerId, now: localNow(this.clock) }) as unknown as CartRow[];

    if (rows.length === 0) return { restaurant: null, items: [], subtotal: 0 };
    const first = rows[0];
    const items: CartLine[] = rows.map((r) => ({
      menuItemId: r.menu_item_id,
      name: r.name,
      price: r.price,
      quantity: r.quantity,
      isVeg: r.is_veg === 1,
      image: r.image,
      isAvailable: r.is_available === 1,
    }));
    return {
      restaurant: {
        id: first.restaurant_id,
        slug: first.restaurant_slug,
        name: first.restaurant_name,
        image: first.restaurant_image,
        area: first.restaurant_area,
        isOpen: first.restaurant_open === 1,
        location: { lat: first.restaurant_lat, lng: first.restaurant_lng },
      },
      items,
      subtotal: items.reduce((sum, i) => sum + i.price * i.quantity, 0),
    };
  }

  /**
   * Sets a dish's quantity (0 removes it). Adding a dish from a different restaurant
   * is refused with code CART_HAS_OTHER_RESTAURANT unless `replace` is true, which empties the cart first.
   */
  setQuantity(customerId: string, menuItemId: string, quantity: number, replace = false): CartWithoutBill {
    const dish = this.db.sql
      .prepare('SELECT m.restaurant_id, m.is_available, r.name AS restaurant_name FROM menu_items m JOIN restaurants r ON r.id = m.restaurant_id WHERE m.id = ? AND r.listed = 1')
      .get(menuItemId) as { restaurant_id: string; is_available: number; restaurant_name: string } | undefined;
    if (!dish) throw new HttpError(404, 'Dish not found');

    if (quantity === 0) {
      this.db.sql.prepare('DELETE FROM cart_items WHERE customer_id = ? AND menu_item_id = ?').run(customerId, menuItemId);
      return this.get(customerId);
    }
    if (dish.is_available !== 1) throw new HttpError(409, 'This dish is not available right now');

    const current = this.get(customerId).restaurant;
    this.db.transaction(() => {
      if (current && current.id !== dish.restaurant_id) {
        if (!replace) {
          throw new HttpError(
            409,
            `Your cart has dishes from ${current.name}. Start a new cart with ${dish.restaurant_name}?`,
            'CART_HAS_OTHER_RESTAURANT',
          );
        }
        this.clear(customerId);
      }
      // Insert, or update the quantity if the dish is already in the cart (an "upsert").
      this.db.sql
        .prepare(
          `INSERT INTO cart_items (customer_id, menu_item_id, quantity, added_at) VALUES (?, ?, ?, ?)
           ON CONFLICT (customer_id, menu_item_id) DO UPDATE SET quantity = excluded.quantity`,
        )
        .run(customerId, menuItemId, quantity, new Date().toISOString());
    });
    return this.get(customerId);
  }

  clear(customerId: string): void {
    this.db.sql.prepare('DELETE FROM cart_items WHERE customer_id = ?').run(customerId);
  }
}
