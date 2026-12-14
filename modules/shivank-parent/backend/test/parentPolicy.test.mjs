import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canManageStudentGuardianLink,
  canPublishParentNotification,
  hasLinkScope,
  isGuardianVerificationManager,
  isParentActor,
  isReadOnlyParentAllowedMethod,
  isVerifiedActiveLink,
  parentRequestHasValidCsrf,
  resolveAuthorizedChildLink,
} from '../src/policy.ts';

test('CSRF check rejects mutating methods without matching token and allows GET', async (t) => {
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    await t.test(method, () => {
      assert.equal(parentRequestHasValidCsrf(method, 'csrf-secret', undefined), false);
      assert.equal(parentRequestHasValidCsrf(method, 'csrf-secret', 'wrong'), false);
      assert.equal(parentRequestHasValidCsrf(method, 'csrf-secret', 'csrf-secret'), true);
    });
  }
  assert.equal(parentRequestHasValidCsrf('GET', 'csrf-secret', undefined), true);
  assert.equal(parentRequestHasValidCsrf('HEAD', 'csrf-secret', undefined), true);
});

test('read-only parent guard blocks POST, PUT, PATCH, DELETE on child records', () => {
  assert.equal(isReadOnlyParentAllowedMethod('GET'), true);
  assert.equal(isReadOnlyParentAllowedMethod('HEAD'), true);
  assert.equal(isReadOnlyParentAllowedMethod('OPTIONS'), true);
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    assert.equal(isReadOnlyParentAllowedMethod(method), false);
  }
});

test('role helpers identify PARENT and authorized guardian verification managers', () => {
  assert.equal(isParentActor({ assignments: [{ role: 'PARENT' }] }), true);
  assert.equal(isParentActor({ assignments: [{ role: 'STUDENT' }] }), false);

  assert.equal(isGuardianVerificationManager({ assignments: [{ role: 'IT_CELL_ADMIN' }] }), true);
  assert.equal(isGuardianVerificationManager({ assignments: [{ role: 'CLASS_MENTOR', classId: 'CS-A' }] }), true);
  assert.equal(isGuardianVerificationManager({ assignments: [{ role: 'FACULTY' }] }), false);
  assert.equal(isGuardianVerificationManager({ assignments: [{ role: 'PARENT' }] }), false);
});

test('guardian link management enforces college, department, and class scopes', () => {
  assert.equal(canManageStudentGuardianLink({ assignments: [{ role: 'IT_CELL_ADMIN' }] }, 'dept-1', 'CS-A'), true);
  assert.equal(canManageStudentGuardianLink({ assignments: [{ role: 'PRINCIPAL' }] }, 'dept-2', 'EC-B'), true);

  const hod = { assignments: [{ role: 'HOD', departmentId: 'dept-cs' }] };
  assert.equal(canManageStudentGuardianLink(hod, 'dept-cs', 'CS-A'), true);
  assert.equal(canManageStudentGuardianLink(hod, 'dept-me', 'ME-A'), false);

  const mentor = { assignments: [{ role: 'CLASS_MENTOR', classId: 'CS-2026-A' }] };
  assert.equal(canManageStudentGuardianLink(mentor, 'dept-cs', 'cs-2026-a'), true);
  assert.equal(canManageStudentGuardianLink(mentor, 'dept-cs', 'CS-2026-B'), false);

  assert.equal(canManageStudentGuardianLink({ assignments: [{ role: 'PARENT' }] }, 'dept-cs', 'CS-2026-A'), false);
});

test('verified active link check blocks pending, revoked, deleted, or non-read-only links', () => {
  const validLink = {
    parentProfileId: 'PARP-01',
    studentId: 'STU-01',
    relationship: 'father',
    verificationStatus: 'verified',
    accessMode: 'read_only',
    deletedAt: null,
    scopes: { academics: true, attendance: true, results: true, fees: false, notifications: true, library: true },
  };
  assert.equal(isVerifiedActiveLink(validLink), true);
  assert.equal(isVerifiedActiveLink({ ...validLink, verificationStatus: 'pending' }), false);
  assert.equal(isVerifiedActiveLink({ ...validLink, verificationStatus: 'revoked' }), false);
  assert.equal(isVerifiedActiveLink({ ...validLink, verificationStatus: 'rejected' }), false);
  assert.equal(isVerifiedActiveLink({ ...validLink, deletedAt: new Date().toISOString() }), false);
  assert.equal(isVerifiedActiveLink({ ...validLink, accessMode: 'read_write' }), false);
});

test('resolveAuthorizedChildLink supports multi-child access and rejects unlinked, unverified, or out-of-scope requests', () => {
  const links = [
    {
      parentProfileId: 'PARP-01',
      studentId: 'STU-101',
      relationship: 'father',
      verificationStatus: 'verified',
      accessMode: 'read_only',
      deletedAt: null,
      scopes: { academics: true, attendance: true, results: true, fees: true, notifications: true, library: true },
    },
    {
      parentProfileId: 'PARP-01',
      studentId: 'STU-102',
      relationship: 'father',
      verificationStatus: 'verified',
      accessMode: 'read_only',
      deletedAt: null,
      scopes: { academics: true, attendance: true, results: true, fees: false, notifications: true, library: false },
    },
    {
      parentProfileId: 'PARP-01',
      studentId: 'STU-103',
      relationship: 'legal_guardian',
      verificationStatus: 'pending',
      accessMode: 'read_only',
      deletedAt: null,
      scopes: { academics: true, attendance: true, results: true, fees: true, notifications: true, library: true },
    },
  ];

  const child1 = resolveAuthorizedChildLink('stu-101', links, 'fees');
  assert.equal(child1.ok, true);
  if (child1.ok) assert.equal(child1.link.studentId, 'STU-101');

  const child2Attendance = resolveAuthorizedChildLink('STU-102', links, 'attendance');
  assert.equal(child2Attendance.ok, true);
  assert.equal(hasLinkScope(links[1], 'fees'), false);

  const child2Fees = resolveAuthorizedChildLink('STU-102', links, 'fees');
  assert.equal(child2Fees.ok, false);
  if (!child2Fees.ok) assert.equal(child2Fees.status, 403);

  const pendingChild = resolveAuthorizedChildLink('STU-103', links, 'academics');
  assert.equal(pendingChild.ok, false);
  if (!pendingChild.ok) assert.equal(pendingChild.status, 403);

  const unlinkedChild = resolveAuthorizedChildLink('STU-999', links, 'academics');
  assert.equal(unlinkedChild.ok, false);
  if (!unlinkedChild.ok) assert.equal(unlinkedChild.status, 403);
});

test('canPublishParentNotification restricts college-wide notices to IT Cell Admin and Principal while scoping student notices', () => {
  assert.equal(canPublishParentNotification({ assignments: [{ role: 'IT_CELL_ADMIN' }] }, null), true);
  assert.equal(canPublishParentNotification({ assignments: [{ role: 'PRINCIPAL' }] }, null), true);
  assert.equal(canPublishParentNotification({ assignments: [{ role: 'HOD', departmentId: 'dept-cs' }] }, null), false);
  assert.equal(
    canPublishParentNotification({ assignments: [{ role: 'HOD', departmentId: 'dept-cs' }] }, { departmentId: 'dept-cs', classId: 'CS-A' }),
    true,
  );
  assert.equal(
    canPublishParentNotification({ assignments: [{ role: 'CLASS_MENTOR', classId: 'CS-A' }] }, { departmentId: 'dept-cs', classId: 'CS-B' }),
    false,
  );
  assert.equal(canPublishParentNotification({ assignments: [{ role: 'PARENT' }] }, { departmentId: 'dept-cs', classId: 'CS-A' }), false);
});
