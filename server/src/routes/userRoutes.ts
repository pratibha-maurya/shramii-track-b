import { Router } from 'express';
import { requireAuth, requireRole } from '../auth/middleware.js';
import type { Database } from '../db.js';

/** /api/users: the list the admin needs for the "assign agent" dropdown. Other user management is in /api/admin. */
export function userRoutes(db: Database): Router {
  const router = Router();
  router.use(requireAuth, requireRole('ADMIN'));

  // Only active agents: a blocked agent can't be given a delivery.
  router.get('/agents', (_req, res) => {
    res.json(db.listUsersByRole('AGENT', 'ACTIVE').map(({ id, name, email }) => ({ id, name, email })));
  });

  return router;
}
