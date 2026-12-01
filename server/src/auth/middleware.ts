import type { NextFunction, Request, Response } from 'express';
import { AUTH_COOKIE } from '../config.js';
import type { Database } from '../db.js';
import type { PublicUser, Role } from '../types.js';
import { verifyToken } from './jwt.js';

declare module 'express-serve-static-core' {
  interface Request {
    user?: PublicUser;
  }
}

/**
 * A blocked account loses access on its very next request, not when its 2-hour token expires:
 * the token alone can't know about a block that happened after it was issued. One indexed
 * primary-key lookup per logged-in request. Runs before every route.
 */
export function rejectBlockedAccounts(db: Database) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = verifyToken(req.cookies?.[AUTH_COOKIE] as string | undefined);
    if (user && db.findUserById(user.id)?.status === 'BLOCKED') {
      res.clearCookie(AUTH_COOKIE, { path: '/' });
      res.status(401).json({ message: 'This account has been blocked' });
      return;
    }
    next();
  };
}

/** Authentication: who are you? 401 if there is no valid token cookie. */
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const user = verifyToken(req.cookies?.[AUTH_COOKIE] as string | undefined);
  if (!user) {
    res.status(401).json({ message: 'Please log in' });
    return;
  }
  req.user = user;
  next();
}

/** Authorization: are you allowed? 403 if your role is not in the list. Use after requireAuth. */
export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ message: 'You do not have access to this action' });
      return;
    }
    next();
  };
}

/** Small helper so route handlers get a typed, non-null user. */
export function currentUser(req: Request): PublicUser {
  if (!req.user) throw new Error('requireAuth must run before this handler');
  return req.user;
}
