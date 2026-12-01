import { randomUUID } from 'node:crypto';
import { EventEmitter } from 'node:events';
import type { Database } from '../db.js';
import { HttpError } from '../http/errors.js';
import type { LatLng, Order, OrderStatus, PublicUser } from '../types.js';
import { cityCentreFor } from './cityLocator.js';

/** The only allowed status moves. Anything else is rejected. */
const NEXT_STATUS: Record<OrderStatus, OrderStatus | null> = {
  CREATED: 'PAID',
  PAID: 'ASSIGNED',
  ASSIGNED: 'DELIVERED',
  DELIVERED: null,
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return NEXT_STATUS[from] === to;
}

/** Central rule for "who can see this order". Used by REST routes and by the WebSocket. */
export function canView(user: PublicUser, order: Order): boolean {
  if (user.role === 'ADMIN') return true;
  if (user.role === 'AGENT') return order.agentId === user.id;
  return order.customerId === user.id;
}

/** The simulated drop-off is a random point near the pickup (roughly ±3 km). */
function randomPointNear(centre: LatLng): LatLng {
  const offset = () => (Math.random() - 0.5) * 0.06;
  return { lat: centre.lat + offset(), lng: centre.lng + offset() };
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

  create(customer: PublicUser, input: { item: string; address: string; amountRupees: number }): Order {
    const now = new Date().toISOString();
    // Pickup hub = centre of the city named in the address, so a Patna order is tracked in Patna.
    const pickup = cityCentreFor(input.address);
    return this.db.insertOrder({
      id: randomUUID(),
      customerId: customer.id,
      agentId: null,
      item: input.item,
      address: input.address,
      amount: Math.round(input.amountRupees * 100),
      status: 'CREATED',
      pickup,
      dropoff: randomPointNear(pickup),
      createdAt: now,
      updatedAt: now,
    });
  }

  list(user: PublicUser, params: ListParams): OrderPage {
    const q = params.q?.toLowerCase();
    const matches = this.db.orders.filter(
      (o) =>
        canView(user, o) &&
        (!params.status || o.status === params.status) &&
        (!q || o.item.toLowerCase().includes(q) || o.address.toLowerCase().includes(q)),
    );
    // Newest first, then cut out just the page that was asked for.
    const sorted = [...matches].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const start = (params.page - 1) * params.limit;
    return { items: sorted.slice(start, start + params.limit), page: params.page, limit: params.limit, total: matches.length };
  }

  /** 404 (not 403) when the user can't see it, so we don't reveal that the order exists. */
  getVisible(user: PublicUser, id: string): Order {
    const order = this.db.orders.find((o) => o.id === id);
    if (!order || !canView(user, order)) throw new HttpError(404, 'Order not found');
    return order;
  }

  findById(id: string): Order | undefined {
    return this.db.orders.find((o) => o.id === id);
  }

  assign(orderId: string, agentId: string): Order {
    const order = this.findById(orderId);
    if (!order) throw new HttpError(404, 'Order not found');
    const agent = this.db.users.find((u) => u.id === agentId && u.role === 'AGENT');
    if (!agent) throw new HttpError(400, 'Agent not found');
    return this.moveTo(order, 'ASSIGNED', { agentId });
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

  private moveTo(order: Order, next: OrderStatus, extra: Partial<Order> = {}): Order {
    if (!canTransition(order.status, next)) {
      throw new HttpError(409, `Cannot move an order from ${order.status} to ${next}`);
    }
    const updated = this.db.updateOrder(order.id, { ...extra, status: next });
    if (!updated) throw new HttpError(404, 'Order not found');
    this.events.emit('status', updated);
    return updated;
  }
}
