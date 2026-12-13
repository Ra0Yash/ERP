import { csrfMatches } from '../../../../shared/auth/backend/csrf.js';

type Assignment = { role: string; departmentId?: string | null; classId?: string | null };
type Actor = { assignments: Assignment[] };

export function adminRequestHasValidCsrf(method: string, expected: string | undefined, supplied: string | undefined): boolean {
  if (['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase())) return true;
  return csrfMatches(expected, supplied);
}

export function studentIdAllowedForRole(role: string, studentId?: string): boolean {
  return studentId === undefined || role === 'STUDENT';
}

export function canManageTarget(actor: Actor, targets: Assignment[], rules: Record<string, string[]>): boolean {
  if (!targets.length) return false;
  const delegated = targets.every((target) => actor.assignments.some((assignment) => rules[assignment.role]?.includes(target.role)));
  if (!delegated) return false;

  if (actor.assignments.some((assignment) => assignment.role === 'IT_CELL_ADMIN')) {
    return targets.every((entry) => entry.role !== 'IT_CELL_ADMIN');
  }
  if (actor.assignments.some((assignment) => assignment.role === 'PRINCIPAL')) {
    return targets.every((entry) => !['IT_CELL_ADMIN', 'PRINCIPAL'].includes(entry.role));
  }

  const scopes = actor.assignments.filter((entry) => ['DEAN', 'HOD'].includes(entry.role) && entry.departmentId).map((entry) => entry.departmentId!);
  if (scopes.length) {
    return targets.every((entry) => scopes.includes(String(entry.departmentId ?? '')) && !['IT_CELL_ADMIN', 'PRINCIPAL', 'DEAN'].includes(entry.role));
  }

  const classes = actor.assignments.filter((entry) => entry.role === 'CLASS_MENTOR' && entry.classId).map((entry) => entry.classId);
  return targets.every((entry) => entry.role === 'STUDENT' && !!entry.classId && classes.includes(entry.classId));
}
