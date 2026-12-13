import { randomBytes, timingSafeEqual } from 'node:crypto';

export function createCsrfToken() { return randomBytes(32).toString('base64url'); }

export function csrfMatches(expected, supplied) {
  if (!expected || !supplied) return false;
  const a = Buffer.from(expected); const b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}
