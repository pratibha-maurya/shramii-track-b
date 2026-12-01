import { Router } from 'express';
import type { AddressService } from '../addresses/addressService.js';
import { currentUser, requireAuth, requireRole } from '../auth/middleware.js';
import type { CartService } from '../cart/cartService.js';
import type { CheckoutService } from '../orders/checkoutService.js';
import { addressSchema, cartItemSchema, cartQuery } from '../schemas.js';

/** Cart and saved addresses: customers only, always scoped to the logged-in customer. */
export function cartRoutes(cart: CartService, checkout: CheckoutService, addresses: AddressService): Router {
  const router = Router();
  // Checked per route (not router.use): this router is mounted at /api, and a router-wide check
  // would also answer unknown /api paths with 401 instead of 404.
  const customer = [requireAuth, requireRole('CUSTOMER')];

  // GET /api/cart?addressId=… also returns the bill (delivery fee depends on the distance to that address).
  router.get('/cart', ...customer, (req, res) => {
    const { addressId } = cartQuery.parse(req.query);
    res.json(checkout.quote(currentUser(req).id, addressId));
  });

  router.put('/cart/items', ...customer, (req, res) => {
    const { menuItemId, quantity, replace } = cartItemSchema.parse(req.body);
    res.json({ ...cart.setQuantity(currentUser(req).id, menuItemId, quantity, replace), bill: null });
  });

  router.delete('/cart', ...customer, (req, res) => {
    cart.clear(currentUser(req).id);
    res.status(204).end();
  });

  router.get('/addresses', ...customer, (req, res) => {
    res.json(addresses.list(currentUser(req).id));
  });

  router.post('/addresses', ...customer, (req, res) => {
    res.status(201).json(addresses.create(currentUser(req).id, addressSchema.parse(req.body)));
  });

  router.delete('/addresses/:id', ...customer, (req, res) => {
    addresses.delete(currentUser(req).id, req.params.id as string);
    res.status(204).end();
  });

  return router;
}
