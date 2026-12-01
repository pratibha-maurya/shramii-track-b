import bcrypt from 'bcryptjs';
import { Router, type Response } from 'express';
import { randomUUID } from 'node:crypto';
import { AUTH_COOKIE, config } from '../config.js';
import type { Database } from '../db.js';
import { signToken, verifyToken } from '../auth/jwt.js';
import { HttpError } from '../http/errors.js';
import { loginSchema, signupSchema } from '../schemas.js';
import type { PublicUser, User } from '../types.js';

const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

function toPublic(user: User): PublicUser {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

/**
 * The JWT goes in an httpOnly cookie: JavaScript in the page cannot read it,
 * so an XSS bug cannot steal it. SameSite=Lax stops other sites from sending it on POSTs.
 */
function setAuthCookie(res: Response, user: PublicUser): void {
  res.cookie(AUTH_COOKIE, signToken(user), {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProduction,
    maxAge: TWO_HOURS_MS,
    path: '/',
  });
}

export function authRoutes(db: Database): Router {
  const router = Router();

  router.post('/signup', async (req, res) => {
    const input = signupSchema.parse(req.body);
    if (db.findUserByEmail(input.email)) {
      throw new HttpError(409, 'An account with this email already exists');
    }
    const user = db.insertUser({
      id: randomUUID(),
      name: input.name,
      email: input.email,
      role: input.role,
      status: input.role === 'VENDOR' ? 'PENDING' : 'ACTIVE',
      passwordHash: await bcrypt.hash(input.password, 10),
      createdAt: new Date().toISOString(),
    });
    setAuthCookie(res, toPublic(user));
    res.status(201).json({ user: toPublic(user) });
  });

  router.post('/login', async (req, res) => {
    const input = loginSchema.parse(req.body);
    const user = db.findUserByEmail(input.email);
    // Same message for "no such user" and "wrong password", so attackers can't discover emails.
    if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
      throw new HttpError(401, 'Invalid email or password');
    }
    if (user.status === 'BLOCKED') throw new HttpError(403, 'This account has been blocked. Contact support.');
    setAuthCookie(res, toPublic(user));
    res.json({ user: toPublic(user) });
  });

  router.post('/logout', (_req, res) => {
    res.clearCookie(AUTH_COOKIE, { path: '/' });
    res.status(204).end();
  });

  // "Who am I?" on page load. Logged out is a normal answer here (user: null), not an error,
  // so the browser console stays free of 401s on every visit to the login page.
  router.get('/me', (req, res) => {
    res.json({ user: verifyToken(req.cookies?.[AUTH_COOKIE] as string | undefined) });
  });

  return router;
}
