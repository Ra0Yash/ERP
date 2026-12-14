import { csrfMatches } from '../../../../shared/auth/backend/csrf.js';

export type ParentScopeKey = 'academics' | 'attendance' | 'results' | 'fees' | 'notifications' | 'library';

export type PolicyAssignment = {
  role: string;
  departmentId?: string | null;
  classId?: string | null;
};

export type PolicyActor = {
  id?: string;
  parentProfileId?: string;
  assignments: PolicyAssignment[];
};

export type PolicyGuardianLink = {
  _id?: string;
  parentProfileId: string;
  studentId: string;
  relationship: string;
  isPrimaryGuardian?: boolean;
  verificationStatus: string;
  accessMode: string;
  deletedAt?: Date | string | null;
  scopes?: Partial<Record<ParentScopeKey, boolean>> | null;
};

const GUARDIAN_MANAGER_ROLES = new Set(['IT_CELL_ADMIN', 'PRINCIPAL', 'DEAN', 'HOD', 'CLASS_MENTOR']);

/**
 * Purpose: Validate CSRF tokens on state-changing Parent Portal requests while allowing safe read methods.
 * Inputs: HTTP method, expected session CSRF token, and supplied X-CSRF-Token header value.
 * Outputs: Boolean indicating whether the request passes CSRF verification.
 * Side Effects: None.
 */
export function parentRequestHasValidCsrf(method: string, expected: string | undefined, supplied: string | undefined): boolean {
  if (['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase())) return true;
  return csrfMatches(expected, supplied);
}

/**
 * Purpose: Enforce initial read-only access on parent child-data endpoints by permitting only safe HTTP read methods.
 * Inputs: HTTP request method string.
 * Outputs: Boolean true for GET/HEAD/OPTIONS, false for mutating methods.
 * Side Effects: None.
 */
export function isReadOnlyParentAllowedMethod(method: string): boolean {
  return ['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase());
}

/**
 * Purpose: Determine whether the authenticated actor holds the PARENT role.
 * Inputs: Actor assignment summary.
 * Outputs: Boolean true if actor has a PARENT assignment.
 * Side Effects: None.
 */
export function isParentActor(actor: PolicyActor): boolean {
  return actor.assignments.some((entry) => entry.role === 'PARENT');
}

/**
 * Purpose: Determine whether the authenticated actor holds an administrative or mentor role authorized to manage guardian links.
 * Inputs: Actor assignment summary.
 * Outputs: Boolean true if actor holds IT_CELL_ADMIN, PRINCIPAL, DEAN, HOD, or CLASS_MENTOR.
 * Side Effects: None.
 */
export function isGuardianVerificationManager(actor: PolicyActor): boolean {
  return actor.assignments.some((entry) => GUARDIAN_MANAGER_ROLES.has(entry.role));
}

/**
 * Purpose: Enforce department and class scope when staff view, create, or verify guardian-student links for a given student.
 * Inputs: Actor assignments, target student departmentId string, and target student classId string.
 * Outputs: Boolean true when actor scope covers the student.
 * Side Effects: None.
 */
export function canManageStudentGuardianLink(
  actor: PolicyActor,
  studentDepartmentId: string,
  studentClassId: string,
): boolean {
  if (actor.assignments.some((entry) => entry.role === 'IT_CELL_ADMIN' || entry.role === 'PRINCIPAL')) {
    return true;
  }

  const normalizedDeptId = studentDepartmentId.trim();
  const normalizedClassId = studentClassId.trim().toUpperCase();

  for (const assignment of actor.assignments) {
    if ((assignment.role === 'DEAN' || assignment.role === 'HOD') && assignment.departmentId) {
      if (String(assignment.departmentId).trim() === normalizedDeptId) return true;
    }
    if (assignment.role === 'CLASS_MENTOR' && assignment.classId) {
      if (assignment.classId.trim().toUpperCase() === normalizedClassId) return true;
    }
  }

  return false;
}

/**
 * Purpose: Verify that a guardian-student link is active, non-deleted, verified, and strictly read-only.
 * Inputs: Guardian link record fields.
 * Outputs: Boolean true if link grants verified read-only access.
 * Side Effects: None.
 */
export function isVerifiedActiveLink(link: PolicyGuardianLink): boolean {
  return (
    (link.deletedAt === null || link.deletedAt === undefined) &&
    link.verificationStatus === 'verified' &&
    link.accessMode === 'read_only'
  );
}

/**
 * Purpose: Check whether a guardian link permits viewing a specific child information scope.
 * Inputs: Guardian link record and requested scope key.
 * Outputs: Boolean indicating scope authorization.
 * Side Effects: None.
 */
export function hasLinkScope(link: PolicyGuardianLink, scope: ParentScopeKey): boolean {
  return Boolean(link.scopes?.[scope]);
}

/**
 * Purpose: Resolve and authorize a requested student ID against a guardian's link records and optional scope requirement.
 * Inputs: Requested studentId string, list of guardian links belonging to the parent, and optional required scope.
 * Outputs: Discriminated authorization result containing either the authorized link or HTTP status and error message.
 * Side Effects: None.
 */
export function resolveAuthorizedChildLink<T extends PolicyGuardianLink>(
  requestedStudentId: string,
  links: T[],
  requiredScope?: ParentScopeKey,
): { ok: true; link: T } | { ok: false; status: 400 | 403; error: string } {
  const normalized = requestedStudentId.trim().toUpperCase();
  if (!normalized) {
    return { ok: false, status: 400, error: 'A valid student ID is required.' };
  }

  const matching = links.find((item) => item.studentId.trim().toUpperCase() === normalized);
  if (!matching) {
    return { ok: false, status: 403, error: 'Access denied: this student is not linked to your guardian account.' };
  }

  if (!isVerifiedActiveLink(matching)) {
    return { ok: false, status: 403, error: 'Guardian link is pending verification or has been revoked.' };
  }

  if (requiredScope && !hasLinkScope(matching, requiredScope)) {
    return { ok: false, status: 403, error: `Read-only ${requiredScope} access is not enabled for this guardian link.` };
  }

  return { ok: true, link: matching };
}

/**
 * Purpose: Verify whether an acting staff member can publish a parent notification for a target student or college-wide scope.
 * Inputs: Acting staff PolicyActor and optional target student departmentId/classId (null when targeting all in college).
 * Outputs: Boolean true when actor scope permits publishing the parent notification.
 * Side Effects: None.
 */
export function canPublishParentNotification(
  actor: PolicyActor,
  targetStudent?: { departmentId: string; classId: string } | null,
): boolean {
  if (!isGuardianVerificationManager(actor)) return false;
  if (!targetStudent) {
    return actor.assignments.some((entry) => entry.role === 'IT_CELL_ADMIN' || entry.role === 'PRINCIPAL');
  }
  return canManageStudentGuardianLink(actor, targetStudent.departmentId, targetStudent.classId);
}

