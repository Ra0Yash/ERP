import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { User } from '../../../modules/shivank-admin/database/models/User.js';

declare module 'express-session' {
  interface SessionData {
    userId?: string;
    csrfToken?: string;
  }
}

export type Actor = {
  id: string;
  loginId: string;
  displayName: string;
  studentId?: string;
  assignments: Array<{ role: string; departmentId?: string; classId?: string; permissions: string[] }>;
  status: string;
  mustChangePassword: boolean;
};

export function createCsrfToken(): string { return randomBytes(32).toString('base64url'); }
export function csrfMatches(expected: string | undefined, supplied: string | undefined): boolean {
  if (!expected || !supplied) return false;
  const a = Buffer.from(expected); const b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function requireAuthenticated(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.session.userId) { res.status(401).json({ error: 'Authentication required.' }); return; }
    const account = await User.findOne({ _id: req.session.userId, status: 'active', deletedAt: null }).lean();
    if (!account) { req.session.destroy(() => undefined); res.status(401).json({ error: 'Authentication required.' }); return; }
    res.locals.actor = {
      id: String(account._id), loginId: account.loginId, displayName: account.displayName,
      studentId: account.studentId ?? undefined,
      assignments: account.assignments.map((entry) => ({ role: entry.role, departmentId: entry.departmentId ? String(entry.departmentId) : undefined, classId: entry.classId ?? undefined, permissions: entry.permissions ?? [] })),
      status: account.status,
      mustChangePassword: account.mustChangePassword,
    } satisfies Actor;
    const authPath = `${req.baseUrl}${req.path}`.replace(/^\/api(?=\/)/, '');
    const passwordChangeAllowlist = ['/auth/change-password', '/auth/me', '/auth/logout'];
    if (account.mustChangePassword && !passwordChangeAllowlist.includes(authPath)) {
      res.status(403).json({ error: 'Change your temporary password before using the portal.' }); return;
    }
    next();
  } catch (error) { next(error); }
}

export async function deleteUserSessions(userId: string, exceptSessionId?: string) {
  const filter: Record<string, unknown> = { session: { $regex: `"userId":"${userId}"` } };
  if (exceptSessionId) filter._id = { $ne: exceptSessionId };
  await User.db.collection('sessions').deleteMany(filter);
}

export function requireAnyRole(...roles: string[]) {
  return (_req: Request, res: Response, next: NextFunction) => {
    const actor = res.locals.actor as Actor | undefined;
    if (!actor || !actor.assignments.some((assignment) => roles.includes(assignment.role))) { res.status(403).json({ error: 'You do not have permission to perform this action.' }); return; }
    next();
  };
}

export function actorFrom(res: Response): Actor { return res.locals.actor as Actor; }
