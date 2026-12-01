import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { ROLES, type PublicUser, type Role } from '../types.js';

interface TokenPayload {
  sub: string;
  role: Role;
  name: string;
  email: string;
}

export function signToken(user: PublicUser): string {
  const payload: TokenPayload = { sub: user.id, role: user.role, name: user.name, email: user.email };
  return jwt.sign(payload, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
    algorithm: 'HS256',
  });
}

/** Returns the user inside a valid token, or null if the token is missing, expired or tampered. */
export function verifyToken(token: string | undefined): PublicUser | null {
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    if (typeof decoded === 'string') return null;
    const { sub, role, name, email } = decoded as Partial<TokenPayload>;
    if (!sub || !role || !ROLES.includes(role) || !name || !email) return null;
    return { id: sub, role, name, email };
  } catch {
    return null;
  }
}
