import { Router } from 'express';
import { requireAuth, requireRole } from '../auth/middleware.js';
import type { Database } from '../db.js';

export function userRoutes(db: Database): Router {
  const router = Router();

  // Admin needs the list of agents to fill the "assign" dropdown.
  router.get('/agents', requireAuth, requireRole('ADMIN'), (_req, res) => {
    const agents = db.users
      .filter((u) => u.role === 'AGENT')
      .map(({ id, name, email }) => ({ id, name, email }));
    res.json(agents);
  });

  return router;
}
