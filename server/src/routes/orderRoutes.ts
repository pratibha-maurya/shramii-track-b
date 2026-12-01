import { Router } from 'express';
import { currentUser, requireAuth, requireRole } from '../auth/middleware.js';
import type { CheckoutService } from '../orders/checkoutService.js';
import type { OrderService } from '../orders/orderService.js';
import { assignSchema, listOrdersQuery, placeOrderSchema } from '../schemas.js';

export function orderRoutes(orders: OrderService, checkout: CheckoutService): Router {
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

  router.patch('/:id/deliver', requireRole('AGENT'), (req, res) => {
    res.json(orders.markDelivered(currentUser(req), req.params.id as string));
  });

  return router;
}
