import type { NextFunction, Request, Response } from 'express';
import { getSession } from './security.js';
import { users, setActor } from './store.js';
import type { Role, User } from './types.js';

declare global {
  namespace Express { interface Request { authUser?: User; } }
}

export function authenticate(req: Request, res: Response, next: NextFunction) {
  const token = req.header('authorization')?.replace(/^Bearer\s+/i, '');
  const session = getSession(token);
  if (!session) return res.status(401).json({ message: 'Authentication required' });
  const user = users.find(u => u.id === session.userId);
  if (!user) return res.status(401).json({ message: 'User session is invalid' });
  req.authUser = user;
  setActor(`${user.role}:${user.id}`);
  res.on('finish', () => setActor('system'));
  next();
}

export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.authUser || !roles.includes(req.authUser.role)) {
      return res.status(403).json({ message: 'You do not have permission for this resource' });
    }
    next();
  };
}

export function publicUser(user: User) {
  const { passwordHash, ...safe } = user;
  return safe;
}
