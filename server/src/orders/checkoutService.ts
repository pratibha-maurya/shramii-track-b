import { randomUUID } from 'node:crypto';
import { formatAddress, type AddressService } from '../addresses/addressService.js';
import type { CartService } from '../cart/cartService.js';
import { DELIVERY_RULES, priceOrder } from '../cart/pricing.js';
import type { Database } from '../db.js';
import { distanceKm } from '../geo.js';
import { HttpError } from '../http/errors.js';
import type { Bill, Cart, OrderDetail, PublicUser } from '../types.js';

/** Turns the cart into an order. Every price and rule is checked here; the browser only says "this address". */
export class CheckoutService {
  constructor(
    private readonly db: Database,
    private readonly cart: CartService,
    private readonly addresses: AddressService,
  ) {}

  /** Cart plus the bill for one of the customer's addresses (used by the cart page before ordering). */
  quote(customerId: string, addressId?: string): Cart {
    const cart = this.cart.get(customerId);
    if (!addressId || !cart.restaurant) return { ...cart, bill: null };
    const address = this.addresses.get(customerId, addressId);
    return { ...cart, bill: priceOrder(cart.subtotal, distanceKm(cart.restaurant.location, address.location)) };
  }

  placeOrder(customer: PublicUser, addressId: string): OrderDetail {
    const cart = this.cart.get(customer.id);
    const { restaurant } = cart;
    if (!restaurant) throw new HttpError(400, 'Your cart is empty');
    if (!restaurant.isOpen) throw new HttpError(409, `${restaurant.name} is closed right now`);
    const unavailable = cart.items.filter((i) => !i.isAvailable).map((i) => i.name);
    if (unavailable.length) throw new HttpError(409, `No longer available: ${unavailable.join(', ')}. Remove them to continue.`);

    const address = this.addresses.get(customer.id, addressId);
    const bill: Bill = priceOrder(cart.subtotal, distanceKm(restaurant.location, address.location));
    if (!bill.deliverable) {
      throw new HttpError(400, `This address is ${bill.distanceKm} km from ${restaurant.name}. We deliver up to ${DELIVERY_RULES.maxDistanceKm} km.`);
    }

    const now = new Date().toISOString();
    const items = cart.items.map((i) => ({ menuItemId: i.menuItemId, name: i.name, price: i.price, quantity: i.quantity, isVeg: i.isVeg }));
    const order = {
      id: randomUUID(),
      customerId: customer.id,
      agentId: null,
      item: items.map((i) => `${i.quantity} × ${i.name}`).join(', '), // one-line summary for order lists and search
      address: `${address.label}: ${formatAddress(address)}`,
      amount: bill.total,
      status: 'CREATED' as const,
      pickup: restaurant.location,
      dropoff: address.location,
      createdAt: now,
      updatedAt: now,
      restaurantId: restaurant.id,
      restaurantName: restaurant.name,
      subtotal: bill.subtotal,
      deliveryFee: bill.deliveryFee,
      cancelReason: null,
    };

    // Order, its dishes, and emptying the cart happen together or not at all.
    this.db.transaction(() => {
      this.db.insertOrder(order);
      this.db.insertOrderItems(order.id, items);
      this.cart.clear(customer.id);
    });
    return { ...order, items };
  }
}
