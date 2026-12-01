import { EventEmitter } from 'node:events';
import type { Database } from '../db.js';
import { HttpError } from '../http/errors.js';
import type { Order, OrderDetail, OrderStatus, PublicUser } from '../types.js';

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

  list(user: PublicUser, params: ListParams): OrderPage {
    // Scope by role in SQL: admins see everything, agents their assigned orders, customers their own.
    const { items, total } = this.db.listOrders({
      customerId: user.role === 'CUSTOMER' ? user.id : undefined,
      agentId: user.role === 'AGENT' ? user.id : undefined,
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
    if (!order || !canView(user, order)) throw new HttpError(404, 'Order not found');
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
    if (agent?.role !== 'AGENT') throw new HttpError(400, 'Agent not found');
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

  private moveTo(order: Order, next: OrderStatus, extra: { agentId?: string } = {}): Order {
    if (!canTransition(order.status, next)) {
      throw new HttpError(409, `Cannot move an order from ${order.status} to ${next}`);
    }
    const updated = this.db.updateOrder(order.id, { ...extra, status: next });
    if (!updated) throw new HttpError(404, 'Order not found');
    this.events.emit('status', updated);
    return updated;
  }
}
