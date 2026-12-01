import { Router } from 'express';
import { currentUser, requireAuth, requireRole } from '../auth/middleware.js';
import type { CheckoutService } from '../orders/checkoutService.js';
import type { OrderService } from '../orders/orderService.js';
import { assignSchema, listOrdersQuery, placeOrderSchema, rejectOrderSchema } from '../schemas.js';

/** refund: gives the money back for an order (see payments/refund.ts); passed in so tests can swap it. */
export function orderRoutes(orders: OrderService, checkout: CheckoutService, refund: (orderId: string) => Promise<boolean>): Router {
  const router = Router();
  router.use(requireAuth);

  // Every role can list, but the service only returns the orders that role may see.
  router.get('/', (req, res) => {
    res.json(orders.list(currentUser(req), listOrdersQuery.parse(req.query)));
  });

  router.get('/:id', (req, res) => {
    res.json(orders.getDetail(currentUser(req), req.params.id as string));
  });

  // Checkout: the order is built from the customer's cart on the server; the body only names the address.
  router.post('/', requireRole('CUSTOMER'), (req, res) => {
    const { addressId } = placeOrderSchema.parse(req.body);
    res.status(201).json(checkout.placeOrder(currentUser(req), addressId));
  });

  router.patch('/:id/assign', requireRole('ADMIN'), (req, res) => {
    const { agentId } = assignSchema.parse(req.body);
    res.json(orders.assign(req.params.id as string, agentId));
  });

  // Restaurant owner's steps. The service checks the order belongs to their restaurant (404 otherwise).
  router.patch('/:id/accept', requireRole('VENDOR'), (req, res) => {
    res.json(orders.accept(currentUser(req), req.params.id as string));
  });

  router.patch('/:id/preparing', requireRole('VENDOR'), (req, res) => {
    res.json(orders.startPreparing(currentUser(req), req.params.id as string));
  });

  router.patch('/:id/ready', requireRole('VENDOR'), (req, res) => {
    res.json(orders.markReady(currentUser(req), req.params.id as string));
  });

  router.patch('/:id/reject', requireRole('VENDOR'), async (req, res) => {
    const { reason } = rejectOrderSchema.parse(req.body);
    const order = orders.reject(currentUser(req), req.params.id as string, reason);
    const refunded = await refund(order.id);
    res.json({ ...order, refunded });
  });

  router.patch('/:id/cancel', requireRole('ADMIN'), async (req, res) => {
    const { reason } = rejectOrderSchema.parse(req.body);
    const order = orders.cancelByAdmin(req.params.id as string, reason);
    const refunded = await refund(order.id);
    res.json({ ...order, refunded });
  });

  router.patch('/:id/picked-up', requireRole('AGENT'), (req, res) => {
    res.json(orders.markPickedUp(currentUser(req), req.params.id as string));
  });

  router.patch('/:id/deliver', requireRole('AGENT'), (req, res) => {
    res.json(orders.markDelivered(currentUser(req), req.params.id as string));
  });

  return router;
}
