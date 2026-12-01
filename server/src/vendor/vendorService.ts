import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import type { CatalogRepository } from '../catalog/catalogRepository.js';
import { localNow, type Clock } from '../clock.js';
import type { Database } from '../db.js';
import { distanceKm, SERVICE_AREA } from '../geo.js';
import { HttpError } from '../http/errors.js';
import type { dishSchema, dishUpdateSchema, restaurantSchema, restaurantUpdateSchema } from '../schemas.js';
import type { PublicUser, RestaurantDetail, UserStatus } from '../types.js';

type NewRestaurant = z.infer<typeof restaurantSchema>;
type RestaurantChanges = z.infer<typeof restaurantUpdateSchema>;
type NewDish = z.infer<typeof dishSchema>;
type DishChanges = z.infer<typeof dishUpdateSchema>;

export interface VendorProfile {
  status: UserStatus;
  restaurant: RestaurantDetail | null;
}

/** "Dum Darbar & Grill" → "dum-darbar-grill" */
const slugify = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'restaurant';

/**
 * Everything a restaurant owner manages: their restaurant's details and its menu.
 * Each method works only on the restaurant owned by the logged-in owner.
 */
export class VendorService {
  constructor(
    private readonly db: Database,
    private readonly catalog: CatalogRepository,
    private readonly clock: Clock,
  ) {}

  profile(vendor: PublicUser): VendorProfile {
    const status = this.db.findUserById(vendor.id)?.status ?? 'BLOCKED';
    const restaurantId = this.db.restaurantIdOwnedBy(vendor.id);
    return { status, restaurant: restaurantId ? this.detail(restaurantId) : null };
  }

  createRestaurant(vendor: PublicUser, input: NewRestaurant): RestaurantDetail {
    this.assertApproved(vendor);
    if (this.db.restaurantIdOwnedBy(vendor.id)) throw new HttpError(409, 'You already have a restaurant');
    this.assertInServiceArea(input.location);
    if (input.opensAt === input.closesAt) throw new HttpError(400, 'Opening and closing times must differ');

    const id = randomUUID();
    this.db.sql
      .prepare(
        `INSERT INTO restaurants (id, slug, name, description, cuisines, image, area, address, city, lat, lng, rating, rating_count,
           cost_for_two, delivery_minutes, pure_veg, opens_at, closes_at, accepting_orders, owner_id, created_at)
         VALUES (:id, :slug, :name, :description, :cuisines, :image, :area, :address, :city, :lat, :lng, 0, 0,
           :costForTwo, :deliveryMinutes, :pureVeg, :opensAt, :closesAt, :acceptingOrders, :ownerId, :createdAt)`,
      )
      .run({
        id,
        slug: this.uniqueSlug(input.name),
        name: input.name,
        description: input.description,
        cuisines: input.cuisines.join(', '),
        image: input.image,
        area: input.area,
        address: input.address,
        city: SERVICE_AREA.name,
        lat: input.location.lat,
        lng: input.location.lng,
        costForTwo: input.costForTwoRupees * 100,
        deliveryMinutes: input.deliveryMinutes,
        pureVeg: input.pureVeg ? 1 : 0,
        opensAt: input.opensAt,
        closesAt: input.closesAt,
        acceptingOrders: input.acceptingOrders ? 1 : 0,
        ownerId: vendor.id,
        createdAt: new Date().toISOString(),
      });
    return this.detail(id);
  }

  updateRestaurant(vendor: PublicUser, changes: RestaurantChanges): RestaurantDetail {
    const current = this.ownRestaurant(vendor);
    if (changes.location) this.assertInServiceArea(changes.location);
    if ((changes.opensAt ?? current.opensAt) === (changes.closesAt ?? current.closesAt)) {
      throw new HttpError(400, 'Opening and closing times must differ');
    }
    if (changes.pureVeg && current.menu.some((d) => !d.isVeg)) {
      throw new HttpError(400, 'Remove the non-veg dishes before marking the restaurant pure veg');
    }

    // Only the columns that were sent are updated (column names come from this fixed map, never from input).
    const columns: Record<string, string | number> = {};
    if (changes.name !== undefined) columns.name = changes.name;
    if (changes.description !== undefined) columns.description = changes.description;
    if (changes.cuisines !== undefined) columns.cuisines = changes.cuisines.join(', ');
    if (changes.image !== undefined) columns.image = changes.image;
    if (changes.area !== undefined) columns.area = changes.area;
    if (changes.address !== undefined) columns.address = changes.address;
    if (changes.location !== undefined) Object.assign(columns, { lat: changes.location.lat, lng: changes.location.lng });
    if (changes.costForTwoRupees !== undefined) columns.cost_for_two = changes.costForTwoRupees * 100;
    if (changes.deliveryMinutes !== undefined) columns.delivery_minutes = changes.deliveryMinutes;
    if (changes.pureVeg !== undefined) columns.pure_veg = changes.pureVeg ? 1 : 0;
    if (changes.opensAt !== undefined) columns.opens_at = changes.opensAt;
    if (changes.closesAt !== undefined) columns.closes_at = changes.closesAt;
    if (changes.acceptingOrders !== undefined) columns.accepting_orders = changes.acceptingOrders ? 1 : 0;
    this.updateRow('restaurants', current.id, columns);
    return this.detail(current.id);
  }

  addDish(vendor: PublicUser, input: NewDish): RestaurantDetail {
    const restaurant = this.ownRestaurant(vendor);
    if (restaurant.pureVeg && !input.isVeg) throw new HttpError(400, 'This is a pure veg restaurant: only veg dishes can be added');
    const nextSort = restaurant.menu.length;
    this.db.sql
      .prepare(
        `INSERT INTO menu_items (id, restaurant_id, name, description, category, section, price, is_veg, image,
           is_available, is_bestseller, sort_order, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        randomUUID(), restaurant.id, input.name, input.description, input.category, input.section,
        Math.round(input.priceRupees * 100), input.isVeg ? 1 : 0, input.image, input.isAvailable ? 1 : 0,
        input.isBestseller ? 1 : 0, nextSort, new Date().toISOString(),
      );
    return this.detail(restaurant.id);
  }

  updateDish(vendor: PublicUser, dishId: string, changes: DishChanges): RestaurantDetail {
    const restaurant = this.ownRestaurant(vendor);
    const dish = restaurant.menu.find((d) => d.id === dishId);
    if (!dish) throw new HttpError(404, 'Dish not found');
    if (restaurant.pureVeg && changes.isVeg === false) throw new HttpError(400, 'This is a pure veg restaurant');

    const columns: Record<string, string | number | null> = {};
    if (changes.name !== undefined) columns.name = changes.name;
    if (changes.description !== undefined) columns.description = changes.description;
    if (changes.section !== undefined) columns.section = changes.section;
    if (changes.category !== undefined) columns.category = changes.category;
    if (changes.priceRupees !== undefined) columns.price = Math.round(changes.priceRupees * 100);
    if (changes.isVeg !== undefined) columns.is_veg = changes.isVeg ? 1 : 0;
    if (changes.isBestseller !== undefined) columns.is_bestseller = changes.isBestseller ? 1 : 0;
    if (changes.isAvailable !== undefined) columns.is_available = changes.isAvailable ? 1 : 0;
    if (changes.image !== undefined) columns.image = changes.image;
    this.updateRow('menu_items', dishId, columns);
    return this.detail(restaurant.id);
  }

  /** Removes a dish from the menu. Past orders keep their own copy of its name and price. */
  deleteDish(vendor: PublicUser, dishId: string): RestaurantDetail {
    const restaurant = this.ownRestaurant(vendor);
    const { changes } = this.db.sql.prepare('DELETE FROM menu_items WHERE id = ? AND restaurant_id = ?').run(dishId, restaurant.id);
    if (changes === 0) throw new HttpError(404, 'Dish not found');
    return this.detail(restaurant.id);
  }

  // ---- helpers -----------------------------------------------------------

  /** Owners can manage a restaurant only after an admin has approved their account. */
  private assertApproved(vendor: PublicUser): void {
    const status = this.db.findUserById(vendor.id)?.status;
    if (status !== 'ACTIVE') {
      throw new HttpError(403, 'Your restaurant account is waiting for an admin to approve it', 'VENDOR_NOT_APPROVED');
    }
  }

  private ownRestaurant(vendor: PublicUser): RestaurantDetail {
    this.assertApproved(vendor);
    const id = this.db.restaurantIdOwnedBy(vendor.id);
    if (!id) throw new HttpError(404, 'Set up your restaurant first');
    return this.detail(id);
  }

  private detail(restaurantId: string): RestaurantDetail {
    const { slug } = this.db.sql.prepare('SELECT slug FROM restaurants WHERE id = ?').get(restaurantId) as { slug: string };
    const restaurant = this.catalog.getRestaurant(slug, localNow(this.clock), true); // owners still see a hidden restaurant
    if (!restaurant) throw new HttpError(404, 'Restaurant not found');
    return restaurant;
  }

  private assertInServiceArea(location: { lat: number; lng: number }): void {
    if (distanceKm(location, SERVICE_AREA.centre) > SERVICE_AREA.radiusKm) {
      throw new HttpError(400, `Restaurants must be in ${SERVICE_AREA.name}. Move the pin inside the city.`);
    }
  }

  /** "dum-darbar", or "dum-darbar-2" if that is taken. */
  private uniqueSlug(name: string): string {
    const base = slugify(name);
    const taken = (slug: string) => this.db.sql.prepare('SELECT 1 FROM restaurants WHERE slug = ?').get(slug) !== undefined;
    let slug = base;
    for (let n = 2; taken(slug); n++) slug = `${base}-${n}`;
    return slug;
  }

  /** UPDATE with only the given columns. Column names come from the callers' fixed lists above, never from user input. */
  private updateRow(table: 'restaurants' | 'menu_items', id: string, columns: Record<string, string | number | null>): void {
    const names = Object.keys(columns);
    if (names.length === 0) return;
    const assignments = names.map((c) => `${c} = :${c}`).join(', ');
    this.db.sql.prepare(`UPDATE ${table} SET ${assignments} WHERE id = :id`).run({ ...columns, id });
  }
}
