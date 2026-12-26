import { Router } from 'express';
import mongoose, { Types } from 'mongoose';
import { z } from 'zod';
import { invalidateHierarchyGraph } from '../../../../shared/auth/backend/hierarchyGraph.js';
import { actorFrom, requireAnyRole } from '../../../../shared/auth/backend/sessionAuth.js';
import { AttendanceRecord } from '../../../dev-student/database/models/AttendanceRecord.js';
import { GatepassRequest } from '../../../dev-student/database/models/GatepassRequest.js';
import { StudentProfile } from '../../../dev-student/database/models/StudentProfile.js';
import { CommGroup } from '../../../communication/database/models/CommGroup.js';
import { Invoice as FinanceInvoice } from '../../../yash-finance/database/models.js';
import { FacultyAppointment } from '../../../shivank-faculty/database/models/FacultyAppointment.js';
import { AuditLog } from '../../database/models/AuditLog.js';
import { Department } from '../../database/models/Department.js';
import { User } from '../../database/models/User.js';

export const superAdminDataRouter = Router();

// Strictly IT_CELL_ADMIN only for direct cross-module data control.
superAdminDataRouter.use(requireAnyRole('IT_CELL_ADMIN'));

/**
 * Purpose: Escape user search text safely for MongoDB regex queries.
 * Inputs: Raw search string.
 * Outputs: Escaped regex-safe string.
 * Side Effects: None.
 */
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Purpose: Write an immutable audit trail entry for every Super Admin direct data override.
 * Inputs: Actor, module name, summary string, targetId, targetLabel, and metadata object.
 * Outputs: Promise<void>.
 * Side Effects: Inserts document into AuditLog collection.
 */
async function logOverride(
  actor: { id: string; loginId: string },
  moduleKey: string,
  summary: string,
  targetId: string,
  targetLabel: string,
  metadata: Record<string, unknown> = {},
): Promise<void> {
  await AuditLog.create({
    action: 'SUPER_ADMIN_DATA_OVERRIDE',
    actorId: actor.id,
    actorLabel: actor.loginId,
    targetId,
    targetLabel,
    summary: summary.slice(0, 240),
    metadata: { module: moduleKey, ...metadata },
  });
}

/**
 * Purpose: Return a 360-degree cross-module snapshot for any searched student (Profile, Attendance, Invoices, Gatepasses).
 * Inputs: Query string q (Student ID, Roll No, or Name).
 * Outputs: JSON { data: { student, attendance, invoices, gatepasses } } or null student if not found.
 * Side Effects: Read-only parallel MongoDB queries.
 */
superAdminDataRouter.get('/student', async (req, res, next) => {
  try {
    const q = String(req.query.q ?? '').trim();
    if (!q) {
      res.json({ data: { matches: [], selected: null } });
      return;
    }
    const rx = new RegExp(escapeRegex(q), 'i');
    const matches = await StudentProfile.find({
      deletedAt: null,
      $or: [{ studentId: rx }, { rollNumber: rx }, { fullName: rx }],
    })
      .select('studentId rollNumber fullName departmentCode classId semester program status collegeEmail phone')
      .limit(10)
      .lean();

    const target = matches[0] ?? null;
    if (!target) {
      res.json({ data: { matches: [], selected: null } });
      return;
    }

    const [attendance, invoices, gatepasses] = await Promise.all([
      AttendanceRecord.find({ studentId: target.studentId, deletedAt: null })
        .select('courseCode courseTitle semester attendedClasses totalClasses')
        .sort({ semester: -1, courseCode: 1 })
        .lean(),
      FinanceInvoice.find({ studentId: target.studentId })
        .select('invoiceNo title semester dueDate grossPaise scholarshipPaise receipts voidedAt voidReason')
        .sort({ createdAt: -1 })
        .lean(),
      GatepassRequest.find({ studentId: target.studentId, deletedAt: null })
        .select('passType destination reason outDate returnDate status remarks')
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
    ]);

    res.json({
      data: {
        matches: matches.map((m) => ({
          studentId: m.studentId,
          rollNumber: m.rollNumber,
          fullName: m.fullName,
          departmentCode: m.departmentCode,
          classId: m.classId,
          semester: m.semester,
          status: m.status,
        })),
        selected: {
          profile: {
            studentId: target.studentId,
            rollNumber: target.rollNumber,
            fullName: target.fullName,
            departmentCode: target.departmentCode,
            classId: target.classId,
            semester: target.semester,
            program: target.program,
            status: target.status,
            collegeEmail: target.collegeEmail ?? '',
            phone: target.phone ?? '',
          },
          attendance: attendance.map((a) => ({
            _id: String(a._id),
            courseCode: a.courseCode,
            courseTitle: a.courseTitle,
            semester: a.semester,
            attendedClasses: a.attendedClasses,
            totalClasses: a.totalClasses,
            percent: a.totalClasses > 0 ? Math.round((a.attendedClasses / a.totalClasses) * 1000) / 10 : 0,
          })),
          invoices: invoices.map((inv) => {
            const billedPaise = Math.max(0, (inv.grossPaise ?? 0) - (inv.scholarshipPaise ?? 0));
            const paidPaise = (inv.receipts ?? []).reduce((sum, r) => sum + (r.amountPaise ?? 0), 0);
            return {
              invoiceNo: inv.invoiceNo,
              title: inv.title,
              semester: inv.semester,
              dueDate: inv.dueDate,
              billedRupees: Math.round(billedPaise / 100),
              paidRupees: Math.round(paidPaise / 100),
              pendingRupees: Math.max(0, Math.round((billedPaise - paidPaise) / 100)),
              voidedAt: inv.voidedAt ? inv.voidedAt.toISOString() : null,
              voidReason: inv.voidReason ?? '',
            };
          }),
          gatepasses: gatepasses.map((g) => ({
            _id: String(g._id),
            passType: g.passType,
            destination: g.destination,
            reason: g.reason,
            status: g.status,
            outDate: g.outDate.toISOString(),
            returnDate: g.returnDate.toISOString(),
            remarks: g.remarks ?? '',
          })),
        },
      },
    });
  } catch (error) { next(error); }
});

/**
 * Purpose: Directly override a student's attendance counts with mandatory audit reason.
 * Inputs: Record ID param and body { attendedClasses, totalClasses, reason }.
 * Outputs: Updated attendance summary.
 * Side Effects: Updates AttendanceRecord and writes SUPER_ADMIN_DATA_OVERRIDE audit log.
 */
superAdminDataRouter.patch('/attendance/:recordId', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.recordId)) {
      res.status(400).json({ error: 'Invalid attendance record ID.' });
      return;
    }
    const input = z.object({
      attendedClasses: z.coerce.number().int().min(0).max(1000),
      totalClasses: z.coerce.number().int().min(0).max(1000),
      reason: z.string().trim().min(3, 'Enter a short reason for audit log.').max(240),
    }).parse(req.body ?? {});
    if (input.attendedClasses > input.totalClasses) {
      res.status(400).json({ error: 'Attended classes cannot exceed total classes.' });
      return;
    }
    const actor = actorFrom(res);
    const rec = await AttendanceRecord.findOne({ _id: req.params.recordId, deletedAt: null });
    if (!rec) { res.status(404).json({ error: 'Attendance record not found.' }); return; }

    const before = { attendedClasses: rec.attendedClasses, totalClasses: rec.totalClasses };
    rec.attendedClasses = input.attendedClasses;
    rec.totalClasses = input.totalClasses;
    await rec.save();

    await logOverride(
      actor,
      'ATTENDANCE',
      `Updated attendance for ${rec.studentId} (${rec.courseCode}) to ${input.attendedClasses}/${input.totalClasses}.`,
      String(rec._id),
      rec.studentId,
      { before, after: { attendedClasses: input.attendedClasses, totalClasses: input.totalClasses }, reason: input.reason },
    );

    res.json({
      data: {
        _id: String(rec._id),
        attendedClasses: rec.attendedClasses,
        totalClasses: rec.totalClasses,
        percent: rec.totalClasses > 0 ? Math.round((rec.attendedClasses / rec.totalClasses) * 1000) / 10 : 0,
      },
    });
  } catch (error) { next(error); }
});

/**
 * Purpose: Search Finance invoices directly across the institution.
 * Inputs: Query string q (invoiceNo or studentId).
 * Outputs: Array of invoice summaries.
 * Side Effects: Read-only FinanceInvoice query.
 */
superAdminDataRouter.get('/finance/invoices', async (req, res, next) => {
  try {
    const q = String(req.query.q ?? '').trim();
    const filter: Record<string, unknown> = {};
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ invoiceNo: rx }, { studentId: rx }, { title: rx }];
    }
    const invoices = await FinanceInvoice.find(filter)
      .select('invoiceNo studentId title semester dueDate grossPaise scholarshipPaise receipts voidedAt voidReason')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    res.json({
      data: {
        items: invoices.map((inv) => {
          const billedPaise = Math.max(0, (inv.grossPaise ?? 0) - (inv.scholarshipPaise ?? 0));
          const paidPaise = (inv.receipts ?? []).reduce((sum, r) => sum + (r.amountPaise ?? 0), 0);
          return {
            invoiceNo: inv.invoiceNo,
            studentId: inv.studentId,
            title: inv.title,
            semester: inv.semester,
            dueDate: inv.dueDate,
            billedRupees: Math.round(billedPaise / 100),
            paidRupees: Math.round(paidPaise / 100),
            pendingRupees: Math.max(0, Math.round((billedPaise - paidPaise) / 100)),
            voidedAt: inv.voidedAt ? inv.voidedAt.toISOString() : null,
            voidReason: inv.voidReason ?? '',
          };
        }),
      },
    });
  } catch (error) { next(error); }
});

/**
 * Purpose: Soft-void a finance invoice with mandatory reason (never hard-deletes).
 * Inputs: invoiceNo param and body { reason }.
 * Outputs: Updated void metadata.
 * Side Effects: Sets voidedAt/voidReason/voidedBy on FinanceInvoice and writes AuditLog.
 */
superAdminDataRouter.patch('/finance/invoices/:invoiceNo/void', async (req, res, next) => {
  try {
    const invoiceNo = String(req.params.invoiceNo ?? '').trim();
    const input = z.object({
      reason: z.string().trim().min(3, 'Enter a reason for voiding this invoice.').max(240),
    }).parse(req.body ?? {});
    const actor = actorFrom(res);
    const inv = await FinanceInvoice.findOne({ invoiceNo });
    if (!inv) { res.status(404).json({ error: 'Invoice not found.' }); return; }
    if (inv.voidedAt) { res.status(409).json({ error: 'Invoice is already voided.' }); return; }

    inv.voidedAt = new Date();
    inv.voidReason = input.reason;
    inv.voidedBy = actor.loginId;
    await inv.save();

    await logOverride(
      actor,
      'FINANCE',
      `Voided invoice ${invoiceNo} (${inv.studentId}).`,
      String(inv._id),
      invoiceNo,
      { studentId: inv.studentId, reason: input.reason },
    );

    res.json({ data: { invoiceNo, voidedAt: inv.voidedAt.toISOString() } });
  } catch (error) { next(error); }
});

/**
 * Purpose: Search all faculty appointments & duties across the college for Super Admin inspection.
 * Inputs: Optional query string q.
 * Outputs: Array of active faculty appointment summaries.
 * Side Effects: Read-only MongoDB queries.
 */
superAdminDataRouter.get('/faculty', async (req, res, next) => {
  try {
    const q = String(req.query.q ?? '').trim();
    const filter: Record<string, unknown> = {
      status: 'active',
      deletedAt: null,
      'assignments.role': { $in: ['FACULTY', 'CLASS_MENTOR', 'HOD', 'DEAN'] },
    };
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ displayName: rx }, { loginId: rx }, { email: rx }];
    }
    const [users, depts, appts] = await Promise.all([
      User.find(filter).select('_id loginId displayName email assignments').sort({ displayName: 1 }).limit(60).lean(),
      Department.find({ deletedAt: null }).select('_id code name').lean(),
      FacultyAppointment.find({ status: 'active', deletedAt: null })
        .select('facultyUserId title appointmentType classId subjectLabel')
        .lean(),
    ]);
    const deptMap = new Map(depts.map((d) => [String(d._id), d.code]));
    const apptMap = new Map<string, Array<{ title: string; classId: string; appointmentType: string }>>();
    for (const a of appts) {
      const uid = String(a.facultyUserId);
      const list = apptMap.get(uid) ?? [];
      list.push({ title: a.title, classId: a.classId ?? '', appointmentType: a.appointmentType });
      apptMap.set(uid, list);
    }

    res.json({
      data: {
        items: users.map((u) => ({
          _id: String(u._id),
          loginId: u.loginId,
          displayName: u.displayName,
          email: u.email ?? '',
          roles: Array.from(new Set((u.assignments ?? []).map((a) => a.role))),
          departments: Array.from(
            new Set(
              (u.assignments ?? [])
                .map((a) => (a.departmentId ? deptMap.get(String(a.departmentId)) : undefined))
                .filter((code): code is string => Boolean(code)),
            ),
          ),
          appointments: apptMap.get(String(u._id)) ?? [],
        })),
      },
    });
  } catch (error) { next(error); }
});

/**
 * Purpose: Search all communication groups across the college with full member lists for Super Admin cleanup.
 * Inputs: Optional query string q (groupCode, name, or classLabel).
 * Outputs: Array of CommGroup objects with hydrated members.
 * Side Effects: Read-only MongoDB queries.
 */
superAdminDataRouter.get('/comm/groups', async (req, res, next) => {
  try {
    const q = String(req.query.q ?? '').trim();
    const filter: Record<string, unknown> = { deletedAt: null };
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ groupCode: rx }, { name: rx }, { classLabel: rx }];
    }
    const groups = await CommGroup.find(filter).sort({ lastMessageAt: -1 }).limit(30).lean();
    const allMemberIds = Array.from(new Set(groups.flatMap((g) => g.memberIds.map((id) => String(id)))));
    const [users, depts] = await Promise.all([
      allMemberIds.length
        ? User.find({ _id: { $in: allMemberIds.map((id) => new Types.ObjectId(id)) }, deletedAt: null })
            .select('_id loginId displayName assignments.role')
            .lean()
        : [],
      Department.find({ deletedAt: null }).select('_id code').lean(),
    ]);
    const userMap = new Map(users.map((u) => [String(u._id), u]));
    const deptMap = new Map(depts.map((d) => [String(d._id), d.code]));

    res.json({
      data: {
        items: groups.map((g) => ({
          _id: String(g._id),
          groupCode: g.groupCode,
          groupType: g.groupType,
          name: g.name,
          classLabel: g.classLabel,
          departmentCode: deptMap.get(String(g.departmentId)) ?? '',
          memberCount: g.memberIds.length,
          members: g.memberIds
            .map((id) => {
              const u = userMap.get(String(id));
              if (!u) return null;
              return {
                _id: String(u._id),
                loginId: u.loginId,
                displayName: u.displayName,
                role: String(u.assignments?.[0]?.role ?? 'USER'),
              };
            })
            .filter((m): m is { _id: string; loginId: string; displayName: string; role: string } => m !== null),
        })),
      },
    });
  } catch (error) { next(error); }
});

/**
 * Purpose: Directly add or remove any member from a CommGroup and invalidate the Hierarchy Graph.
 * Inputs: groupId param and body { action: 'add' | 'remove', loginId }.
 * Outputs: Updated group member count.
 * Side Effects: Mutates CommGroup.memberIds, logs AuditLog, invalidates hierarchyGraph.
 */
superAdminDataRouter.patch('/comm/groups/:groupId/members', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.groupId)) {
      res.status(400).json({ error: 'Invalid group ID.' });
      return;
    }
    const input = z.object({
      action: z.enum(['add', 'remove']),
      loginId: z.string().trim().min(1).max(40),
    }).parse(req.body ?? {});
    const actor = actorFrom(res);
    const group = await CommGroup.findOne({ _id: req.params.groupId, deletedAt: null });
    if (!group) { res.status(404).json({ error: 'Group not found.' }); return; }
    const user = await User.findOne({ loginId: input.loginId.toUpperCase(), deletedAt: null }).select('_id loginId displayName').lean();
    if (!user) { res.status(404).json({ error: 'No account found with that Login ID.' }); return; }

    const targetOid = user._id as Types.ObjectId;
    if (input.action === 'add') {
      await CommGroup.updateOne({ _id: group._id }, { $addToSet: { memberIds: targetOid } });
    } else {
      await CommGroup.updateOne({ _id: group._id }, { $pull: { memberIds: targetOid } });
    }

    invalidateHierarchyGraph();
    await logOverride(
      actor,
      'COMM_GROUP',
      `${input.action === 'add' ? 'Added' : 'Removed'} ${user.loginId} ${input.action === 'add' ? 'to' : 'from'} group ${group.name}.`,
      String(group._id),
      group.groupCode,
      { action: input.action, memberLoginId: user.loginId },
    );

    res.json({ data: { groupId: String(group._id), loginId: user.loginId, action: input.action } });
  } catch (error) { next(error); }
});
