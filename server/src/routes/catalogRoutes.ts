import { Router } from 'express';
import { FOOD_CATEGORIES } from '../catalog/categories.js';
import type { CatalogRepository } from '../catalog/catalogRepository.js';
import { localTime } from '../catalog/openingHours.js';
import { config } from '../config.js';
import { HttpError } from '../http/errors.js';
import { dishSearchQuery, restaurantListQuery } from '../schemas.js';

/**
 * Public, read-only catalogue: anyone can browse restaurants and menus without logging in,
 * like the big food apps. Logging in is needed only to order.
 */
export function catalogRoutes(catalog: CatalogRepository, clock: () => Date = () => new Date()): Router {
  const router = Router();
  const now = () => localTime(clock(), config.timeZone);

  router.get('/categories', (_req, res) => {
    const inUse = catalog.categoriesInUse();
    res.json(FOOD_CATEGORIES.filter((c) => inUse.has(c.slug)));
  });

  router.get('/restaurants', (req, res) => {
    const { page, limit, veg, ...filters } = restaurantListQuery.parse(req.query);
    const { items, total } = catalog.listRestaurants({ ...filters, vegOnly: veg, now: now(), limit, offset: (page - 1) * limit });
    res.json({ items, page, limit, total });
  });

  router.get('/restaurants/:slug', (req, res) => {
    const restaurant = catalog.getRestaurant(req.params.slug, now());
    if (!restaurant) throw new HttpError(404, 'Restaurant not found');
    res.json(restaurant);
  });

  router.get('/dishes', (req, res) => {
    const { q } = dishSearchQuery.parse(req.query);
    res.json(catalog.searchDishes(q, 8));
  });

  return router;
}
