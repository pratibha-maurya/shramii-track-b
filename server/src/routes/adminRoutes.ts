import { Router } from 'express';
import type { AdminService } from '../admin/adminService.js';
import { currentUser, requireAuth, requireRole } from '../auth/middleware.js';
import { adminRestaurantsQuery, adminRestaurantUpdate, adminUsersQuery, userStatusSchema } from '../schemas.js';

/** /api/admin: the admin dashboard's overview, people and restaurant management. Admins only. */
export function adminRoutes(admin: AdminService): Router {
  const router = Router();
  router.use(requireAuth, requireRole('ADMIN'));

  router.get('/stats', (_req, res) => {
    res.json(admin.stats(new Date()));
  });

  router.get('/users', (req, res) => {
    res.json(admin.listUsers(adminUsersQuery.parse(req.query)));
  });

  // Approve / reject a restaurant owner, block / unblock anyone (except admins and yourself).
  router.patch('/users/:id/status', (req, res) => {
    const { status } = userStatusSchema.parse(req.body);
    admin.setUserStatus(currentUser(req), req.params.id as string, status);
    res.json({ id: req.params.id, status });
  });

  router.get('/restaurants', (req, res) => {
    res.json(admin.listRestaurants(adminRestaurantsQuery.parse(req.query)));
  });

  router.patch('/restaurants/:id', (req, res) => {
    admin.updateRestaurant(req.params.id as string, adminRestaurantUpdate.parse(req.body));
    res.status(204).end();
  });

  return router;
}
