import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { actorFrom, csrfMatches, deleteUserSessions, requireAnyRole, requireAuthenticated, type Actor } from '../../../../shared/auth/backend/sessionAuth.js';
import { AdminSetting } from '../../database/models/AdminSetting.js';
import { AuditLog } from '../../database/models/AuditLog.js';
import { Department } from '../../database/models/Department.js';
import { USER_ROLES, User, type UserRole } from '../../database/models/User.js';

export const adminRouter = Router();
const adminRoles = ['IT_CELL_ADMIN', 'PRINCIPAL', 'DEAN', 'HOD'];
const defaults: Record<string, string[]> = {
  IT_CELL_ADMIN: ['PRINCIPAL', 'DEAN', 'HOD', 'FACULTY', 'CLASS_MENTOR', 'STUDENT', 'PARENT', 'STAFF'],
  PRINCIPAL: ['DEAN', 'HOD', 'FACULTY', 'CLASS_MENTOR', 'STAFF'],
  DEAN: ['HOD', 'FACULTY', 'CLASS_MENTOR', 'STAFF'],
  HOD: ['FACULTY', 'CLASS_MENTOR', 'STAFF'],
  CLASS_MENTOR: ['STUDENT'],
};
const idSchema = z.string().regex(/^[a-f\d]{24}$/i);
const userSchema = z.object({
  displayName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254).optional(),
  role: z.enum(USER_ROLES),
  departmentId: idSchema.optional(),
  classId: z.string().trim().min(1).max(80).optional(),
  studentId: z.string().trim().min(1).max(80).optional(),
});
const paginationSchema = z.object({ limit: z.coerce.number().int().min(1).max(100).default(50), page: z.coerce.number().int().min(1).max(10000).default(1) });
const departmentSchema = z.object({ code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{2,12}$/), name: z.string().trim().min(2).max(100), description: z.string().trim().max(400).optional() });
const departmentPatchSchema = z.object({ code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{2,12}$/).optional(), name: z.string().trim().min(2).max(100).optional(), description: z.string().trim().max(400).optional(), status: z.enum(['active', 'inactive']).optional() }).refine((body) => Object.keys(body).length > 0);
const roleRuleSchema = z.object({ actorRole: z.enum(USER_ROLES), assignableRoles: z.array(z.enum(USER_ROLES)).max(USER_ROLES.length) });
const delegationSchema = z.object({ delegationRules: z.array(roleRuleSchema) });

adminRouter.use(requireAuthenticated);
adminRouter.use((req, res, next) => {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !csrfMatches(req.session.csrfToken, req.header('X-CSRF-Token'))) {
    res.status(403).json({ error: 'Security token expired. Refresh and try again.' }); return;
  }
  next();
});

function inRole(actor: Actor, ...roles: string[]) { return actor.assignments.some((entry) => roles.includes(entry.role)); }
function departmentScopes(actor: Actor) { return actor.assignments.filter((entry) => ['DEAN', 'HOD'].includes(entry.role) && entry.departmentId).map((entry) => entry.departmentId!); }
function escapeRegex(input: string) { return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function visibleUserQuery(actor: Actor): Record<string, unknown> {
  if (inRole(actor, 'IT_CELL_ADMIN')) return {};
  if (inRole(actor, 'PRINCIPAL')) return { $nor: [{ 'assignments.role': 'IT_CELL_ADMIN' }] };
  const scopes = departmentScopes(actor);
  if (scopes.length) return { assignments: { $elemMatch: { departmentId: { $in: scopes } } } };
  const classes = actor.assignments.filter((entry) => entry.role === 'CLASS_MENTOR' && entry.classId);
  if (classes.length) return { assignments: { $elemMatch: { role: 'STUDENT', classId: { $in: classes.map((entry) => entry.classId) } } } };
  return { _id: null };
}
async function canManageTarget(actor: Actor, targetAssignments: Array<{ role: string; departmentId?: unknown; classId?: string | null }>) {
  if (!targetAssignments.length) return false;
  const rules = await delegationRules();
  const delegated = targetAssignments.every((target) => actor.assignments.some((assignment) => rules[assignment.role]?.includes(target.role)));
  if (!delegated) return false;
  if (inRole(actor, 'IT_CELL_ADMIN')) return targetAssignments.every((entry) => entry.role !== 'IT_CELL_ADMIN');
  if (inRole(actor, 'PRINCIPAL')) return targetAssignments.every((entry) => !['IT_CELL_ADMIN', 'PRINCIPAL'].includes(entry.role));
  const scopes = departmentScopes(actor);
  if (scopes.length) return targetAssignments.length > 0 && targetAssignments.every((entry) => scopes.includes(String(entry.departmentId ?? '')) && !['IT_CELL_ADMIN', 'PRINCIPAL', 'DEAN'].includes(entry.role));
  const classes = actor.assignments.filter((entry) => entry.role === 'CLASS_MENTOR' && entry.classId).map((entry) => entry.classId);
  return targetAssignments.length > 0 && targetAssignments.every((entry) => entry.role === 'STUDENT' && !!entry.classId && classes.includes(entry.classId));
}
async function delegationRules(): Promise<Record<string, string[]>> {
  const saved = await AdminSetting.findOne({ key: 'role-delegation' }).lean();
  if (!saved || !Array.isArray((saved.value as { delegationRules?: unknown[] }).delegationRules)) return defaults;
  const rules = (saved.value as { delegationRules: Array<{ actorRole: string; assignableRoles: string[] }> }).delegationRules;
  return Object.fromEntries(Object.entries(defaults).map(([actorRole, maximum]) => {
    const configured = rules.find((rule) => rule.actorRole === actorRole)?.assignableRoles;
    return [actorRole, configured ? configured.filter((role) => maximum.includes(role)) : maximum];
  }));
}
async function mayAssign(actor: Actor, role: UserRole, departmentId?: string, classId?: string) {
  const rules = await delegationRules();
  const grantor = actor.assignments.find((assignment) => rules[assignment.role]?.includes(role));
  if (!grantor) return false;
  if (grantor.role === 'CLASS_MENTOR') return role === 'STUDENT' && !!grantor.classId && grantor.classId === classId;
  if (['DEAN', 'HOD'].includes(grantor.role)) return !!departmentId && grantor.departmentId === departmentId;
  if (role === 'CLASS_MENTOR' && !classId) return false;
  if (['DEAN', 'HOD', 'FACULTY'].includes(role) && !departmentId) return false;
  return true;
}
async function audit(actor: Actor, action: string, summary: string, targetId?: string, targetLabel?: string, metadata: Record<string, unknown> = {}) {
  await AuditLog.create({ action, actorId: actor.id, actorLabel: actor.loginId, targetId, targetLabel, summary, metadata });
}
async function uniqueLoginId(role: UserRole) {
  const prefix: Record<UserRole, string> = { IT_CELL_ADMIN: 'IT', PRINCIPAL: 'PRI', DEAN: 'DEA', HOD: 'HOD', FACULTY: 'FAC', CLASS_MENTOR: 'MEN', STUDENT: 'STU', PARENT: 'PAR', STAFF: 'STF' };
  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = `${prefix[role]}-${randomBytes(4).toString('hex').toUpperCase()}`;
    if (!(await User.exists({ loginId: candidate }))) return candidate;
  }
  throw new Error('Could not allocate a unique login ID.');
}
function scopedDepartments(actor: Actor): Record<string, unknown> {
  if (inRole(actor, 'IT_CELL_ADMIN', 'PRINCIPAL')) return { deletedAt: null };
  const scopes = departmentScopes(actor);
  return scopes.length ? { _id: { $in: scopes }, deletedAt: null } : { _id: null };
}

adminRouter.get('/dashboard', requireAnyRole(...adminRoles), async (_req, res, next) => {
  try {
    const actor = actorFrom(res);
    const collegeWide = inRole(actor, 'IT_CELL_ADMIN', 'PRINCIPAL');
    const scopes = departmentScopes(actor);
    const facultyFilter: Record<string, unknown> = { 'assignments.role': 'FACULTY', status: 'active', deletedAt: null };
    const studentFilter: Record<string, unknown> = { 'assignments.role': 'STUDENT', status: 'active', deletedAt: null };
    const departmentFilter: Record<string, unknown> = { status: 'active', deletedAt: null };
    if (!collegeWide) {
      facultyFilter.assignments = { $elemMatch: { role: 'FACULTY', departmentId: { $in: scopes } } };
      studentFilter.assignments = { $elemMatch: { role: 'STUDENT', departmentId: { $in: scopes } } };
      departmentFilter._id = { $in: scopes };
    }
    const [students, faculty, departments, recentActivity] = await Promise.all([
      User.countDocuments(studentFilter),
      User.countDocuments(facultyFilter),
      Department.countDocuments(departmentFilter),
      AuditLog.find(collegeWide ? {} : { actorId: actor.id }).sort({ createdAt: -1 }).limit(8).lean(),
    ]);
    const unavailable = 'The owning portal has not connected its data API yet.';
    res.json({ data: {
      students: { value: students, note: 'Active student accounts; this is not the official enrollment total.' },
      faculty: { value: faculty, note: 'Active faculty accounts' },
      departments: { value: departments, note: 'Active departments' },
      courses: { value: null, note: 'Academic course catalog is not connected.' },
      feeCollection: { value: null, note: 'Finance portal data is not connected.' },
      pendingFees: { value: null, note: unavailable },
      attendance: { value: null, note: 'Attendance data is not connected.' },
      examinations: { value: null, note: 'Examination portal data is not connected.' },
      recentActivity: recentActivity.map((entry) => ({ _id: String(entry._id), action: entry.action, actorLabel: entry.actorLabel, targetLabel: entry.targetLabel, createdAt: entry.createdAt.toISOString(), summary: entry.summary })),
      notifications: [{ title: 'Module integrations pending', message: 'Finance, student, attendance, and examination metrics appear when their owners connect their APIs.', tone: 'info' }],
    } });
  } catch (error) { next(error); }
});

adminRouter.get('/departments', requireAnyRole(...adminRoles), async (req, res, next) => {
  try {
    const query = escapeRegex(String(req.query.q ?? '').trim()); const { limit, page } = paginationSchema.parse(req.query);
    const filter = scopedDepartments(actorFrom(res));
    if (query) Object.assign(filter, { $or: [{ name: { $regex: query, $options: 'i' } }, { code: { $regex: query, $options: 'i' } }] });
    const records = await Department.find(filter).sort({ name: 1 }).skip((page - 1) * limit).limit(limit).lean();
    const ids = records.map((record) => record._id);
    const hodIds = records.map((record) => record.hodUserId).filter(Boolean);
    const hoods = hodIds.length ? await User.find({ _id: { $in: hodIds }, status: 'active', deletedAt: null }).select('displayName').lean() : [];
    const facultyCounts = ids.length ? await User.aggregate([{ $match: { status: 'active', deletedAt: null } }, { $unwind: '$assignments' }, { $match: { 'assignments.role': 'FACULTY', 'assignments.departmentId': { $in: ids } } }, { $group: { _id: '$assignments.departmentId', count: { $sum: 1 } } }]) : [];
    res.json({ data: { items: records.map((record) => ({ ...record, _id: String(record._id), hodName: hoods.find((hod) => String(hod._id) === String(record.hodUserId))?.displayName, facultyCount: facultyCounts.find((item) => String(item._id) === String(record._id))?.count ?? 0 })) } });
  } catch (error) { next(error); }
});

adminRouter.post('/departments', requireAnyRole('IT_CELL_ADMIN', 'PRINCIPAL'), async (req, res, next) => {
  try {
    const input = departmentSchema.parse(req.body); const actor = actorFrom(res);
    const department = await Department.create(input);
    try { await audit(actor, 'DEPARTMENT_CREATED', `Created department ${department.code}.`, String(department._id), department.code); }
    catch (error) { await Department.updateOne({ _id: department._id }, { $set: { status: 'inactive', deletedAt: new Date(), deletedBy: actor.id } }); throw error; }
    res.status(201).json({ data: department });
  } catch (error) { next(error); }
});

adminRouter.patch('/departments/:id', requireAnyRole('IT_CELL_ADMIN', 'PRINCIPAL', 'DEAN', 'HOD'), async (req, res, next) => {
  try {
    if (!idSchema.safeParse(req.params.id).success) { res.status(400).json({ error: 'Invalid department ID.' }); return; }
    const actor = actorFrom(res); const id = req.params.id;
    if (!await Department.exists({ ...scopedDepartments(actor), _id: id })) { res.status(404).json({ error: 'Department not found in your authorized scope.' }); return; }
    const patch = departmentPatchSchema.parse(req.body);
    if (patch.status && !inRole(actor, 'IT_CELL_ADMIN', 'PRINCIPAL')) { res.status(403).json({ error: 'Only college-level administrators can change department status.' }); return; }
    const record = await Department.findOneAndUpdate({ _id: id, deletedAt: null }, { $set: patch }, { new: true, runValidators: true }).lean();
    if (!record) { res.status(404).json({ error: 'Department not found.' }); return; }
    if (patch.status) await audit(actor, patch.status === 'inactive' ? 'DEPARTMENT_DEACTIVATED' : 'DEPARTMENT_ACTIVATED', `${patch.status === 'active' ? 'Activated' : 'Deactivated'} department ${record.code}.`, String(record._id), record.code, { status: patch.status });
    else await audit(actor, 'DEPARTMENT_UPDATED', `Updated department ${record.code}.`, String(record._id), record.code);
    res.json({ data: record });
  } catch (error) { next(error); }
});

adminRouter.patch('/departments/:id/hod', requireAnyRole('IT_CELL_ADMIN', 'PRINCIPAL', 'DEAN'), async (req, res, next) => {
  try {
    if (!idSchema.safeParse(req.params.id).success) { res.status(400).json({ error: 'Invalid department ID.' }); return; }
    const loginId = z.string().trim().min(1).max(40).parse((req.body ?? {}).loginId);
    const actor = actorFrom(res); const departmentId = req.params.id;
    if (!await Department.exists({ ...scopedDepartments(actor), _id: departmentId, status: 'active' })) { res.status(404).json({ error: 'Department not found in your authorized scope.' }); return; }
    const candidate = await User.findOne({ loginId: loginId.toUpperCase(), status: 'active', deletedAt: null, assignments: { $elemMatch: { role: 'HOD', departmentId } } }).select('displayName loginId').lean();
    if (!candidate) { res.status(400).json({ error: 'Select an active HOD already assigned to this department.' }); return; }
    const previous = await Department.findOne({ _id: departmentId, status: 'active', deletedAt: null }).select('hodUserId').lean();
    if (!previous) { res.status(404).json({ error: 'Department not found.' }); return; }
    const department = await Department.findOneAndUpdate({ _id: departmentId, status: 'active', deletedAt: null }, { $set: { hodUserId: candidate._id } }, { new: true }).lean();
    if (!department) { res.status(404).json({ error: 'Department not found.' }); return; }
    try { await audit(actor, 'DEPARTMENT_HOD_ASSIGNED', 'Assigned the department HOD.', departmentId, candidate.loginId, { departmentId }); }
    catch (error) { await Department.updateOne({ _id: departmentId }, { $set: { hodUserId: previous.hodUserId ?? null } }); throw error; }
    res.json({ data: { departmentId, hodName: candidate.displayName, loginId: candidate.loginId } });
  } catch (error) { next(error); }
});

adminRouter.get('/users', requireAnyRole(...adminRoles, 'CLASS_MENTOR'), async (req, res, next) => {
  try {
    const actor = actorFrom(res); const { limit, page } = paginationSchema.parse(req.query);
    const filter: Record<string, unknown> = { ...visibleUserQuery(actor), deletedAt: null };
    if (req.query.status === 'active' || req.query.status === 'inactive') filter.status = req.query.status;
    if (req.query.role && USER_ROLES.includes(String(req.query.role) as UserRole)) {
      const role = String(req.query.role);
      if (filter.assignments && typeof filter.assignments === 'object' && '$elemMatch' in filter.assignments) (filter.assignments as { $elemMatch: Record<string, unknown> }).$elemMatch.role = role;
      else filter['assignments.role'] = role;
    }
    const query = escapeRegex(String(req.query.q ?? '').trim());
    if (query) filter.$or = [{ loginId: { $regex: query, $options: 'i' } }, { displayName: { $regex: query, $options: 'i' } }, { email: { $regex: query, $options: 'i' } }, { studentId: { $regex: query, $options: 'i' } }];
    const [users, total] = await Promise.all([User.find(filter).select('-passwordHash').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), User.countDocuments(filter)]);
    const scopes = departmentScopes(actor); const classes = actor.assignments.filter((entry) => entry.role === 'CLASS_MENTOR' && entry.classId).map((entry) => entry.classId);
    const items = users.map((record) => {
      const assignments = inRole(actor, 'IT_CELL_ADMIN') ? record.assignments : inRole(actor, 'PRINCIPAL') ? record.assignments.filter((entry) => entry.role !== 'IT_CELL_ADMIN') : scopes.length ? record.assignments.filter((entry) => scopes.includes(String(entry.departmentId ?? ''))) : record.assignments.filter((entry) => entry.role === 'STUDENT' && !!entry.classId && classes.includes(entry.classId));
      return { ...record, _id: String(record._id), assignments: assignments.map((assignment) => ({ ...assignment, departmentId: assignment.departmentId ? String(assignment.departmentId) : undefined })) };
    });
    res.json({ data: { items, total, page, pages: Math.max(1, Math.ceil(total / limit)) } });
  } catch (error) { next(error); }
});

adminRouter.post('/users', requireAnyRole(...adminRoles, 'CLASS_MENTOR'), async (req, res, next) => {
  try {
    const input = userSchema.parse(req.body); const actor = actorFrom(res);
    if (input.studentId && input.role !== 'STUDENT') { res.status(400).json({ error: 'Student ID may only be set on a student account.' }); return; }
    if (input.role === 'STUDENT' && (!input.studentId || !input.classId)) { res.status(400).json({ error: 'Student ID and assigned class are required. The Student Portal remains the owner of the student profile.' }); return; }
    if (input.role === 'CLASS_MENTOR' && !input.classId) { res.status(400).json({ error: 'An assigned class is required for a Class Mentor account.' }); return; }
    if (input.role === 'PARENT') { res.status(503).json({ error: 'Parent account creation is waiting for verified guardian-student link integration.' }); return; }
    if (input.role === 'IT_CELL_ADMIN') { res.status(403).json({ error: 'IT Cell administrator role assignment must use a separately approved system provisioning process.' }); return; }
    if (!await mayAssign(actor, input.role, input.departmentId, input.classId)) { res.status(403).json({ error: 'You cannot assign this role or scope.' }); return; }
    if (input.departmentId && !await Department.exists({ _id: input.departmentId, status: 'active', deletedAt: null })) { res.status(400).json({ error: 'Select an active department.' }); return; }
    const loginId = await uniqueLoginId(input.role);
    const temporaryPassword = randomBytes(18).toString('base64url');
    const passwordHash = await bcrypt.hash(temporaryPassword, 12);
    const account = await User.create({ loginId, displayName: input.displayName, email: input.email, studentId: input.studentId, passwordHash, status: 'active', mustChangePassword: true, assignments: [{ role: input.role, departmentId: input.departmentId ? new mongoose.Types.ObjectId(input.departmentId) : undefined, classId: input.classId, permissions: [] }] });
    try { await audit(actor, 'ACCOUNT_CREATED', `Created ${input.role.replaceAll('_', ' ')} account.`, String(account._id), account.loginId, { role: input.role, departmentId: input.departmentId }); }
    catch (error) { await User.updateOne({ _id: account._id }, { $set: { status: 'inactive', deletedAt: new Date(), deletedBy: actor.id, deletionReason: 'Audit record could not be written.' } }); throw error; }
    res.setHeader('Cache-Control', 'no-store');
    res.status(201).json({ data: { loginId: account.loginId, initialPassword: temporaryPassword } });
  } catch (error) { next(error); }
});

adminRouter.patch('/users/:id/status', requireAnyRole(...adminRoles, 'CLASS_MENTOR'), async (req, res, next) => {
  try {
    if (!idSchema.safeParse(req.params.id).success) { res.status(400).json({ error: 'Invalid account ID.' }); return; }
    const status = z.enum(['active', 'inactive']).parse((req.body ?? {}).status); const actor = actorFrom(res);
    if (actor.id === req.params.id) { res.status(403).json({ error: 'You cannot deactivate your own account.' }); return; }
    const account = await User.findOne({ _id: req.params.id, deletedAt: null });
    if (!account || !await canManageTarget(actor, account.assignments.map((entry) => ({ role: entry.role, departmentId: entry.departmentId, classId: entry.classId })))) { res.status(404).json({ error: 'Account not found in your authorized scope.' }); return; }
    const previous = account.status; account.status = status; await account.save();
    try { await audit(actor, status === 'active' ? 'ACCOUNT_ACTIVATED' : 'ACCOUNT_DEACTIVATED', `${status === 'active' ? 'Activated' : 'Deactivated'} account.`, String(account._id), account.loginId, { previousStatus: previous, status }); }
    catch (error) { account.status = previous; await account.save(); throw error; }
    res.json({ data: { id: String(account._id), status: account.status } });
  } catch (error) { next(error); }
});

adminRouter.post('/users/:id/reset-password', requireAnyRole(...adminRoles, 'CLASS_MENTOR'), async (req, res, next) => {
  try {
    if (!idSchema.safeParse(req.params.id).success) { res.status(400).json({ error: 'Invalid account ID.' }); return; }
    const actor = actorFrom(res);
    if (actor.id === req.params.id) { res.status(403).json({ error: 'Use the password change screen to update your own password.' }); return; }
    const account = await User.findOne({ _id: req.params.id, deletedAt: null }).select('+passwordHash');
    if (!account || !await canManageTarget(actor, account.assignments.map((entry) => ({ role: entry.role, departmentId: entry.departmentId, classId: entry.classId })))) { res.status(404).json({ error: 'Account not found in your authorized scope.' }); return; }
    const oldHash = account.passwordHash; const oldMustChangePassword = account.mustChangePassword; const temporaryPassword = randomBytes(18).toString('base64url');
    account.passwordHash = await bcrypt.hash(temporaryPassword, 12); account.mustChangePassword = true; await account.save();
    try { await audit(actor, 'PASSWORD_RESET', 'Generated a one-time temporary password.', String(account._id), account.loginId); }
    catch (error) { account.passwordHash = oldHash; account.mustChangePassword = oldMustChangePassword; await account.save(); throw error; }
    await deleteUserSessions(String(account._id));
    res.setHeader('Cache-Control', 'no-store');
    res.json({ data: { loginId: account.loginId, initialPassword: temporaryPassword } });
  } catch (error) { next(error); }
});

adminRouter.get('/audit-logs', requireAnyRole(...adminRoles), async (req, res, next) => {
  try {
    const actor = actorFrom(res);
    const { limit, page } = paginationSchema.parse(req.query);
    const items = await AuditLog.find(inRole(actor, 'IT_CELL_ADMIN', 'PRINCIPAL') ? {} : { actorId: actor.id }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean();
    res.json({ data: { items: items.map((item) => ({ ...item, _id: String(item._id), actorId: String(item.actorId), createdAt: item.createdAt.toISOString() })) } });
  } catch (error) { next(error); }
});

adminRouter.get('/settings/delegation', requireAnyRole('IT_CELL_ADMIN'), async (_req, res, next) => {
  try { const rules = await delegationRules(); res.json({ data: { delegationRules: Object.entries(rules).map(([actorRole, assignableRoles]) => ({ actorRole, assignableRoles })) } }); }
  catch (error) { next(error); }
});

adminRouter.put('/settings/delegation', requireAnyRole('IT_CELL_ADMIN'), async (req, res, next) => {
  try {
    const actor = actorFrom(res); const input = delegationSchema.parse(req.body);
    if (input.delegationRules.some((rule) => !defaults[rule.actorRole] || rule.assignableRoles.some((role) => !defaults[rule.actorRole].includes(role)))) { res.status(400).json({ error: 'Delegation may only narrow the documented maximum role grants.' }); return; }
    const value = { delegationRules: input.delegationRules.map((rule) => ({ actorRole: rule.actorRole, assignableRoles: [...new Set(rule.assignableRoles)] })) };
    await AdminSetting.findOneAndUpdate({ key: 'role-delegation' }, { $set: { value, updatedBy: actor.id } }, { upsert: true, new: true, runValidators: true });
    await audit(actor, 'ROLE_DELEGATION_UPDATED', 'Updated role delegation policy.', undefined, undefined, { roleCount: value.delegationRules.length });
    res.json({ data: value });
  } catch (error) { next(error); }
});

adminRouter.get('/departments/:id', requireAnyRole(...adminRoles, 'FACULTY'), async (req, res, next) => {
  try {
    if (!idSchema.safeParse(req.params.id).success) { res.status(400).json({ error: 'Invalid department ID.' }); return; }
    const record = await Department.findOne({ ...scopedDepartments(actorFrom(res)), _id: req.params.id }).lean();
    if (!record) { res.status(404).json({ error: 'Department not found.' }); return; }
    res.json({ data: record });
  } catch (error) { next(error); }
});

export const ADMIN_MODULE_ROLES = adminRoles;
