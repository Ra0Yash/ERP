import test from 'node:test';
import assert from 'node:assert/strict';
import { adminRequestHasValidCsrf, canManageTarget, studentIdAllowedForRole } from '../src/securityPolicy.ts';

const delegation = {
  IT_CELL_ADMIN: ['PRINCIPAL', 'DEAN', 'HOD', 'FACULTY', 'CLASS_MENTOR', 'STUDENT', 'PARENT', 'STAFF'],
  PRINCIPAL: ['DEAN', 'HOD', 'FACULTY', 'CLASS_MENTOR', 'STAFF'],
  DEAN: ['HOD', 'FACULTY', 'CLASS_MENTOR', 'STAFF'],
  HOD: ['FACULTY', 'CLASS_MENTOR', 'STAFF'],
  CLASS_MENTOR: ['STUDENT'],
};

test('HOD cannot manage a peer HOD', () => {
  assert.equal(canManageTarget({ assignments: [{ role: 'HOD', departmentId: 'dept-a' }] }, [{ role: 'HOD', departmentId: 'dept-a' }], delegation), false);
});

test('department scope blocks cross-department management', () => {
  assert.equal(canManageTarget({ assignments: [{ role: 'HOD', departmentId: 'dept-a' }] }, [{ role: 'STAFF', departmentId: 'dept-b' }], delegation), false);
});

test('class mentor can manage students only in their assigned class', () => {
  const mentor = { assignments: [{ role: 'CLASS_MENTOR', classId: 'CS-A' }] };
  assert.equal(canManageTarget(mentor, [{ role: 'STUDENT', classId: 'CS-A' }], delegation), true);
  assert.equal(canManageTarget(mentor, [{ role: 'STUDENT', classId: 'CS-B' }], delegation), false);
});

test('missing CSRF is rejected for every admin mutation method', async (t) => {
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    await t.test(method, () => assert.equal(adminRequestHasValidCsrf(method, 'session-token', undefined), false));
  }
  assert.equal(adminRequestHasValidCsrf('GET', 'session-token', undefined), true);
});

test('studentId is rejected for non-student roles', () => {
  assert.equal(studentIdAllowedForRole('HOD', 'S-001'), false);
  assert.equal(studentIdAllowedForRole('STUDENT', 'S-001'), true);
  assert.equal(studentIdAllowedForRole('HOD'), true);
});

test('narrowed delegation rules stop management within an otherwise valid scope', () => {
  const narrowed = { ...delegation, HOD: ['STAFF'] };
  const actor = { assignments: [{ role: 'HOD', departmentId: 'dept-a' }] };
  assert.equal(canManageTarget(actor, [{ role: 'FACULTY', departmentId: 'dept-a' }], narrowed), false);
  assert.equal(canManageTarget(actor, [{ role: 'STAFF', departmentId: 'dept-a' }], narrowed), true);
});
