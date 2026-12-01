import { Router } from 'express';
import { requireAuth, requireRole } from '../auth/middleware.js';
import type { Database } from '../db.js';
import { HttpError } from '../http/errors.js';
import { userStatusSchema } from '../schemas.js';

/** Admin-only user management. */
export function userRoutes(db: Database): Router {
  const router = Router();
  router.use(requireAuth, requireRole('ADMIN'));

  // Admin needs the list of agents to fill the "assign" dropdown.
  router.get('/agents', (_req, res) => {
    res.json(db.listUsersByRole('AGENT').map(({ id, name, email }) => ({ id, name, email })));
  });

  // Restaurant owners waiting for approval.
  router.get('/vendors/pending', (_req, res) => {
    res.json(db.listUsersByRole('VENDOR', 'PENDING').map(({ id, name, email, createdAt }) => ({ id, name, email, createdAt })));
  });

  // Approve (ACTIVE), reject (REJECTED) or block (BLOCKED) a restaurant owner.
  router.patch('/vendors/:id/status', (req, res) => {
    const { status } = userStatusSchema.parse(req.body);
    const vendor = db.findUserById(req.params.id as string);
    if (vendor?.role !== 'VENDOR') throw new HttpError(404, 'Restaurant owner not found');
    db.updateUserStatus(vendor.id, status);
    res.json({ id: vendor.id, status });
  });

  return router;
}
