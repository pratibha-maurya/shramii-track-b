import { Router } from 'express';
import { currentUser, requireAuth, requireRole } from '../auth/middleware.js';
import type { OrderService } from '../orders/orderService.js';
import { assignSchema, createOrderSchema, listOrdersQuery } from '../schemas.js';

export function orderRoutes(orders: OrderService): Router {
  const router = Router();
  router.use(requireAuth);

  // Every role can list, but the service only returns the orders that role may see.
  router.get('/', (req, res) => {
    res.json(orders.list(currentUser(req), listOrdersQuery.parse(req.query)));
  });

  router.get('/:id', (req, res) => {
    res.json(orders.getVisible(currentUser(req), req.params.id as string));
  });

  router.post('/', requireRole('CUSTOMER'), (req, res) => {
    const order = orders.create(currentUser(req), createOrderSchema.parse(req.body));
    res.status(201).json(order);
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
