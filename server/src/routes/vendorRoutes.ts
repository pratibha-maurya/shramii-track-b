import { Router } from 'express';
import { currentUser, requireAuth, requireRole } from '../auth/middleware.js';
import { FOOD_CATEGORIES } from '../catalog/categories.js';
import { PHOTO_LIBRARY } from '../catalog/photoLibrary.js';
import { dishSchema, dishUpdateSchema, restaurantSchema, restaurantUpdateSchema } from '../schemas.js';
import type { VendorService } from '../vendor/vendorService.js';

/** /api/vendor: restaurant owners manage their own restaurant and menu. Orders go through /api/orders. */
export function vendorRoutes(vendors: VendorService): Router {
  const router = Router();
  router.use(requireAuth, requireRole('VENDOR'));

  // Approval status and the owner's restaurant (null until set up). Works while still pending approval.
  router.get('/me', (req, res) => {
    res.json(vendors.profile(currentUser(req)));
  });

  router.get('/photos', (_req, res) => {
    res.json(PHOTO_LIBRARY);
  });

  // Every food category a dish can belong to (the public list shows only categories that have dishes).
  router.get('/categories', (_req, res) => {
    res.json(FOOD_CATEGORIES);
  });

  router.post('/restaurant', (req, res) => {
    res.status(201).json(vendors.createRestaurant(currentUser(req), restaurantSchema.parse(req.body)));
  });

  router.patch('/restaurant', (req, res) => {
    res.json(vendors.updateRestaurant(currentUser(req), restaurantUpdateSchema.parse(req.body)));
  });

  router.post('/menu', (req, res) => {
    res.status(201).json(vendors.addDish(currentUser(req), dishSchema.parse(req.body)));
  });

  router.patch('/menu/:id', (req, res) => {
    res.json(vendors.updateDish(currentUser(req), req.params.id as string, dishUpdateSchema.parse(req.body)));
  });

  router.delete('/menu/:id', (req, res) => {
    res.json(vendors.deleteDish(currentUser(req), req.params.id as string));
  });

  return router;
}
