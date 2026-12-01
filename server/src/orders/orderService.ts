import { EventEmitter } from 'node:events';
import type { Database } from '../db.js';
import { HttpError } from '../http/errors.js';
import type { Order, OrderDetail, OrderStatus, PublicUser } from '../types.js';

/**
 * The only allowed status moves. Anything else is rejected with 409.
 * One straight line, and any unfinished order can be CANCELLED (by its restaurant while it is new,
 * by an admin at any step). Delivered and cancelled orders never change again.
 */
const NEXT_STATUS: Record<OrderStatus, readonly OrderStatus[]> = {
  CREATED: ['PAID', 'CANCELLED'],
  PAID: ['ACCEPTED', 'CANCELLED'],
  ACCEPTED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY', 'CANCELLED'],
  READY: ['ASSIGNED', 'CANCELLED'],
  ASSIGNED: ['PICKED_UP', 'CANCELLED'],
  PICKED_UP: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return NEXT_STATUS[from].includes(to);
}

/**
 * Central rule for "who can see this order". Pure function: the caller passes the id of the
 * restaurant the user owns (restaurant owners only), so this needs no database access.
 */
export function canView(user: PublicUser, order: Order, ownedRestaurantId?: string): boolean {
  switch (user.role) {
    case 'ADMIN':
      return true;
    case 'AGENT':
      return order.agentId === user.id;
    case 'VENDOR':
      return ownedRestaurantId !== undefined && order.restaurantId === ownedRestaurantId;
    default:
      return order.customerId === user.id;
  }
}

export interface ListParams {
  page: number;
  limit: number;
  status?: OrderStatus;
  q?: string;
}

export interface OrderPage {
  items: Order[];
  page: number;
  limit: number;
  total: number;
}

export class OrderService {
  /** Emits 'status' (order) whenever an order changes status. The tracker listens to this. */
  readonly events = new EventEmitter();

  constructor(private readonly db: Database) {}

  /** The restaurant a restaurant owner owns (undefined for everyone else, or before they set one up). */
  ownedRestaurantId(user: PublicUser): string | undefined {
    return user.role === 'VENDOR' ? this.db.restaurantIdOwnedBy(user.id) : undefined;
  }

  /** Visibility check that looks up which restaurant a restaurant owner owns. Used by the REST routes and the WebSocket. */
  canView(user: PublicUser, order: Order): boolean {
    return canView(user, order, this.ownedRestaurantId(user));
  }

  list(user: PublicUser, params: ListParams): OrderPage {
    // Scope by role in SQL: admins see everything, agents their assigned orders,
    // restaurant owners their restaurant's orders, customers their own.
    const ownedRestaurantId = this.ownedRestaurantId(user);
    if (user.role === 'VENDOR' && !ownedRestaurantId) {
      return { items: [], page: params.page, limit: params.limit, total: 0 }; // owner hasn't set up a restaurant yet
    }
    const { items, total } = this.db.listOrders({
      customerId: user.role === 'CUSTOMER' ? user.id : undefined,
      agentId: user.role === 'AGENT' ? user.id : undefined,
      restaurantId: ownedRestaurantId,
      status: params.status,
      q: params.q,
      limit: params.limit,
      offset: (params.page - 1) * params.limit,
    });
    return { items, page: params.page, limit: params.limit, total };
  }

  /** 404 (not 403) when the user can't see it, so we don't reveal that the order exists. */
  getVisible(user: PublicUser, id: string): Order {
    const order = this.db.findOrder(id);
    if (!order || !this.canView(user, order)) throw new HttpError(404, 'Order not found');
    return order;
  }

  /** Order page: the order plus its dishes. Same visibility rule as getVisible. */
  getDetail(user: PublicUser, id: string): OrderDetail {
    const order = this.getVisible(user, id);
    return { ...order, items: this.db.listOrderItems(order.id) };
  }

  findById(id: string): Order | undefined {
    return this.db.findOrder(id);
  }

  assign(orderId: string, agentId: string): Order {
    const order = this.findById(orderId);
    if (!order) throw new HttpError(404, 'Order not found');
    const agent = this.db.findUserById(agentId);
    if (agent?.role !== 'AGENT' || agent.status !== 'ACTIVE') throw new HttpError(400, 'Agent not found or not active');
    return this.moveTo(order, 'ASSIGNED', { agentId });
  }

  // ---- restaurant owner's steps (each checks that the order belongs to their restaurant) ----

  accept(vendor: PublicUser, orderId: string): Order {
    return this.moveTo(this.getVisible(vendor, orderId), 'ACCEPTED');
  }

  startPreparing(vendor: PublicUser, orderId: string): Order {
    return this.moveTo(this.getVisible(vendor, orderId), 'PREPARING');
  }

  markReady(vendor: PublicUser, orderId: string): Order {
    return this.moveTo(this.getVisible(vendor, orderId), 'READY');
  }

  /** The restaurant can't take a paid order. The caller then refunds the payment. */
  reject(vendor: PublicUser, orderId: string, reason: string): Order {
    const order = this.getVisible(vendor, orderId);
    if (order.status !== 'PAID') throw new HttpError(409, 'Only new orders can be rejected. Ask an admin to cancel this one.');
    return this.moveTo(order, 'CANCELLED', { cancelReason: reason });
  }

  /** Admin override: cancel any order that isn't delivered or cancelled yet. The caller refunds it. */
  cancelByAdmin(orderId: string, reason: string): Order {
    const order = this.findById(orderId);
    if (!order) throw new HttpError(404, 'Order not found');
    return this.moveTo(order, 'CANCELLED', { cancelReason: reason });
  }

  /** The agent has collected the food at the restaurant. */
  markPickedUp(agent: PublicUser, orderId: string): Order {
    return this.moveTo(this.getVisible(agent, orderId), 'PICKED_UP');
  }

  markDelivered(agent: PublicUser, orderId: string): Order {
    const order = this.getVisible(agent, orderId);
    return this.moveTo(order, 'DELIVERED');
  }

  markPaid(orderId: string): Order {
    const order = this.findById(orderId);
    if (!order) throw new HttpError(404, 'Order not found');
    if (order.status === 'PAID') return order; // idempotent: confirming twice is harmless
    return this.moveTo(order, 'PAID');
  }

  private moveTo(order: Order, next: OrderStatus, extra: { agentId?: string; cancelReason?: string } = {}): Order {
    if (!canTransition(order.status, next)) {
      throw new HttpError(409, `Cannot move an order from ${order.status} to ${next}`);
    }
    const updated = this.db.updateOrder(order.id, { ...extra, status: next });
    if (!updated) throw new HttpError(404, 'Order not found');
    this.events.emit('status', updated);
    return updated;
  }
}
