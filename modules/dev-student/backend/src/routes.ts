import { Router } from 'express';
import { z } from 'zod';
import { requireAuthenticated } from '../../../../shared/auth/backend/sessionAuth.js';
import { AssignmentSubmission } from '../../database/models/AssignmentSubmission.js';
import { AttendanceRecord } from '../../database/models/AttendanceRecord.js';
import { CourseOffering } from '../../database/models/CourseOffering.js';
import { StudentAnnouncement } from '../../database/models/StudentAnnouncement.js';
import { StudentAssignment } from '../../database/models/StudentAssignment.js';
import { StudentEnrollment } from '../../database/models/StudentEnrollment.js';
import { StudentProfile } from '../../database/models/StudentProfile.js';
import { TimetableSlot, WEEK_DAYS } from '../../database/models/TimetableSlot.js';
import { fetchStudentExamContract, fetchStudentFeeContract } from './contracts/crossModuleContracts.js';
import { requireStudentAccess, requireStudentCsrf, studentProfileFrom } from './middleware/studentAuth.js';

export const studentRouter = Router();

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);

const contactUpdateSchema = z.object({
  phone: z.string().trim().regex(/^[+\d\s()-]{7,20}$/, 'Enter a valid phone number (7-20 digits).').or(z.literal('')).optional(),
  alternateEmail: z.string().trim().email('Enter a valid alternate email address.').max(254).or(z.literal('')).optional(),
  guardianContactName: z.string().trim().min(2).max(120).or(z.literal('')).optional(),
  guardianPhone: z.string().trim().regex(/^[+\d\s()-]{7,20}$/, 'Enter a valid guardian phone number.').or(z.literal('')).optional(),
  currentAddress: z.string().trim().max(300).optional(),
}).strict().refine((body) => Object.keys(body).length > 0, 'Provide at least one contact field to update.');

const assignmentSubmissionSchema = z.object({
  submissionText: z.string().trim().min(5, 'Enter a submission note of at least 5 characters.').max(2000),
  attachmentUrl: z.string().trim().url('Provide a valid http(s) attachment URL.').max(500).refine(
    (value) => /^https?:\/\//i.test(value),
    'Attachment URL must start with http:// or https://.',
  ).or(z.literal('')).optional(),
}).strict();

studentRouter.use(requireAuthenticated, requireStudentCsrf, requireStudentAccess);

function todayWeekdayCode(): (typeof WEEK_DAYS)[number] {
  const dayIndex = new Date().getDay();
  const map: Record<number, (typeof WEEK_DAYS)[number]> = {
    0: 'MON',
    1: 'MON',
    2: 'TUE',
    3: 'WED',
    4: 'THU',
    5: 'FRI',
    6: 'SAT',
  };
  return map[dayIndex] ?? 'MON';
}

function roundPercent(attended: number, total: number): number | null {
  if (total <= 0) return null;
  return Math.round((attended / total) * 1000) / 10;
}

studentRouter.get('/dashboard', async (_req, res, next) => {
  try {
    const profile = studentProfileFrom(res);
    const activeDay = todayWeekdayCode();

    const [enrollments, attendanceRecords, assignments, submissions, todaySlots, announcements, examSummary] = await Promise.all([
      StudentEnrollment.find({ studentId: profile.studentId, semester: profile.semester, status: 'enrolled', deletedAt: null }).lean(),
      AttendanceRecord.find({ studentId: profile.studentId, semester: profile.semester, deletedAt: null }).lean(),
      StudentAssignment.find({ classId: profile.classId, semester: profile.semester, deletedAt: null }).sort({ dueDate: 1 }).lean(),
      AssignmentSubmission.find({ studentId: profile.studentId, deletedAt: null }).lean(),
      TimetableSlot.find({ classId: profile.classId, semester: profile.semester, dayOfWeek: activeDay, deletedAt: null })
        .sort({ startTime: 1 })
        .lean(),
      StudentAnnouncement.find({
        deletedAt: null,
        $or: [
          { audienceScope: 'all' },
          { audienceScope: 'department', departmentId: profile.departmentId },
          { audienceScope: 'class', classId: profile.classId },
        ],
      })
        .sort({ publishedAt: -1 })
        .limit(6)
        .lean(),
      fetchStudentExamContract(profile.studentId),
    ]);

    const totalClasses = attendanceRecords.reduce((sum, record) => sum + record.totalClasses, 0);
    const attendedClasses = attendanceRecords.reduce((sum, record) => sum + record.attendedClasses, 0);
    const overallAttendancePercent = roundPercent(attendedClasses, totalClasses);

    const submittedIds = new Set(
      submissions
        .filter((item) => item.status !== 'pending')
        .map((item) => String(item.assignmentId)),
    );
    const pendingAssignments = assignments.filter((item) => !submittedIds.has(String(item._id)));

    res.json({
      data: {
        profile: {
          studentId: profile.studentId,
          rollNumber: profile.rollNumber,
          fullName: profile.fullName,
          departmentCode: profile.departmentCode,
          departmentName: profile.departmentName,
          classId: profile.classId,
          semester: profile.semester,
          academicYear: profile.academicYear,
          mentorName: profile.mentorName,
        },
        metrics: {
          enrolledCourses: enrollments.length,
          overallAttendancePercent,
          attendedClasses,
          totalClasses,
          pendingAssignments: pendingAssignments.length,
          upcomingExamsCount: examSummary.upcomingExams.length,
        },
        activeDay,
        todaySchedule: todaySlots.map((slot) => ({
          id: String(slot._id),
          dayOfWeek: slot.dayOfWeek,
          startTime: slot.startTime,
          endTime: slot.endTime,
          courseCode: slot.courseCode,
          courseTitle: slot.courseTitle,
          facultyName: slot.facultyName,
          room: slot.room,
          slotType: slot.slotType,
        })),
        upcomingAssignments: pendingAssignments.slice(0, 4).map((item) => ({
          id: String(item._id),
          courseCode: item.courseCode,
          title: item.title,
          dueDate: item.dueDate,
        })),
        upcomingExams: examSummary.upcomingExams.slice(0, 4),
        announcements: announcements.map((item) => ({
          id: String(item._id),
          title: item.title,
          message: item.message,
          category: item.category,
          tone: item.tone,
          publishedAt: item.publishedAt,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
});

studentRouter.get('/profile', (_req, res) => {
  res.json({ data: studentProfileFrom(res) });
});

studentRouter.patch('/profile/contact', async (req, res, next) => {
  try {
    const profile = studentProfileFrom(res);
    const input = contactUpdateSchema.parse(req.body);

    const allowedUpdates: Partial<{
      phone: string;
      alternateEmail: string;
      guardianContactName: string;
      guardianPhone: string;
      currentAddress: string;
    }> = {};

    if (input.phone !== undefined) allowedUpdates.phone = input.phone;
    if (input.alternateEmail !== undefined) allowedUpdates.alternateEmail = input.alternateEmail.toLowerCase();
    if (input.guardianContactName !== undefined) allowedUpdates.guardianContactName = input.guardianContactName;
    if (input.guardianPhone !== undefined) allowedUpdates.guardianPhone = input.guardianPhone;
    if (input.currentAddress !== undefined) allowedUpdates.currentAddress = input.currentAddress;

    const updated = await StudentProfile.findOneAndUpdate(
      { studentId: profile.studentId, deletedAt: null },
      { $set: allowedUpdates },
      { new: true, runValidators: true },
    ).lean();

    if (!updated) {
      res.status(404).json({ error: 'Student profile not found.' });
      return;
    }

    res.json({
      data: {
        ...profile,
        phone: updated.phone ?? '',
        alternateEmail: updated.alternateEmail ?? '',
        guardianContactName: updated.guardianContactName ?? '',
        guardianPhone: updated.guardianPhone ?? '',
        currentAddress: updated.currentAddress ?? '',
      },
    });
  } catch (error) {
    next(error);
  }
});

studentRouter.get('/attendance', async (_req, res, next) => {
  try {
    const profile = studentProfileFrom(res);
    const records = await AttendanceRecord.find({
      studentId: profile.studentId,
      semester: profile.semester,
      deletedAt: null,
    })
      .sort({ courseCode: 1 })
      .lean();

    const totalClasses = records.reduce((sum, item) => sum + item.totalClasses, 0);
    const attendedClasses = records.reduce((sum, item) => sum + item.attendedClasses, 0);

    res.json({
      data: {
        semester: profile.semester,
        overallPercentage: roundPercent(attendedClasses, totalClasses),
        totalClasses,
        attendedClasses,
        subjects: records.map((item) => ({
          id: String(item._id),
          courseCode: item.courseCode,
          courseTitle: item.courseTitle,
          totalClasses: item.totalClasses,
          attendedClasses: item.attendedClasses,
          percentage: roundPercent(item.attendedClasses, item.totalClasses),
          recentLogs: [...item.recentLogs]
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
            .slice(0, 5),
        })),
      },
    });
  } catch (error) {
    next(error);
  }
});

studentRouter.get('/timetable', async (_req, res, next) => {
  try {
    const profile = studentProfileFrom(res);
    const slots = await TimetableSlot.find({
      classId: profile.classId,
      semester: profile.semester,
      deletedAt: null,
    })
      .sort({ startTime: 1 })
      .lean();

    const dayOrder = new Map(WEEK_DAYS.map((day, index) => [day, index]));
    const sorted = [...slots].sort((a, b) => {
      const dayDiff = (dayOrder.get(a.dayOfWeek) ?? 99) - (dayOrder.get(b.dayOfWeek) ?? 99);
      return dayDiff !== 0 ? dayDiff : a.startTime.localeCompare(b.startTime);
    });

    res.json({
      data: {
        classId: profile.classId,
        semester: profile.semester,
        days: WEEK_DAYS,
        slots: sorted.map((slot) => ({
          id: String(slot._id),
          dayOfWeek: slot.dayOfWeek,
          startTime: slot.startTime,
          endTime: slot.endTime,
          courseCode: slot.courseCode,
          courseTitle: slot.courseTitle,
          facultyName: slot.facultyName,
          room: slot.room,
          slotType: slot.slotType,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
});

studentRouter.get('/courses', async (_req, res, next) => {
  try {
    const profile = studentProfileFrom(res);
    const enrollments = await StudentEnrollment.find({
      studentId: profile.studentId,
      semester: profile.semester,
      deletedAt: null,
    }).lean();

    const courseIds = enrollments.map((item) => item.courseOfferingId);
    const [offerings, assignments, submissions] = await Promise.all([
      CourseOffering.find({ _id: { $in: courseIds }, deletedAt: null }).sort({ courseCode: 1 }).lean(),
      StudentAssignment.find({
        classId: profile.classId,
        semester: profile.semester,
        courseOfferingId: { $in: courseIds },
        deletedAt: null,
      })
        .sort({ dueDate: 1 })
        .lean(),
      AssignmentSubmission.find({ studentId: profile.studentId, deletedAt: null }).lean(),
    ]);

    const enrollmentByCourseId = new Map(enrollments.map((item) => [String(item.courseOfferingId), item]));
    const submissionByAssignmentId = new Map(submissions.map((item) => [String(item.assignmentId), item]));

    res.json({
      data: {
        semester: profile.semester,
        courses: offerings.map((course) => ({
          id: String(course._id),
          courseCode: course.courseCode,
          title: course.title,
          credits: course.credits,
          facultyName: course.facultyName,
          syllabusUrl: course.syllabusUrl ?? '',
          materials: course.materials ?? [],
          enrollmentStatus: enrollmentByCourseId.get(String(course._id))?.status ?? 'enrolled',
        })),
        assignments: assignments.map((assignment) => {
          const submission = submissionByAssignmentId.get(String(assignment._id));
          return {
            id: String(assignment._id),
            courseCode: assignment.courseCode,
            courseTitle: assignment.courseTitle,
            title: assignment.title,
            description: assignment.description ?? '',
            dueDate: assignment.dueDate,
            maxMarks: assignment.maxMarks,
            resourceUrl: assignment.resourceUrl ?? '',
            submission: {
              status: submission?.status ?? 'pending',
              submittedAt: submission?.submittedAt ?? null,
              submissionText: submission?.submissionText ?? '',
              attachmentUrl: submission?.attachmentUrl ?? '',
              marksObtained: submission?.marksObtained ?? null,
              feedback: submission?.feedback ?? '',
            },
          };
        }),
      },
    });
  } catch (error) {
    next(error);
  }
});

studentRouter.post('/assignments/:assignmentId/submit', async (req, res, next) => {
  try {
    const profile = studentProfileFrom(res);
    const assignmentId = objectIdSchema.parse(req.params.assignmentId);
    const input = assignmentSubmissionSchema.parse(req.body);

    const assignment = await StudentAssignment.findOne({
      _id: assignmentId,
      classId: profile.classId,
      semester: profile.semester,
      deletedAt: null,
    }).lean();

    if (!assignment) {
      res.status(404).json({ error: 'Assignment not found for your enrolled class and semester.' });
      return;
    }

    const enrolled = await StudentEnrollment.exists({
      studentId: profile.studentId,
      courseOfferingId: assignment.courseOfferingId,
      status: 'enrolled',
      deletedAt: null,
    });
    if (!enrolled) {
      res.status(403).json({ error: 'You are not actively enrolled in this assignment course.' });
      return;
    }

    const existing = await AssignmentSubmission.findOne({
      assignmentId: assignment._id,
      studentId: profile.studentId,
      deletedAt: null,
    }).lean();

    if (existing?.status === 'graded') {
      res.status(409).json({ error: 'This assignment has already been graded and cannot be edited.' });
      return;
    }

    const now = new Date();
    const status = now > new Date(assignment.dueDate) ? 'late' : 'submitted';

    const saved = await AssignmentSubmission.findOneAndUpdate(
      { assignmentId: assignment._id, studentId: profile.studentId },
      {
        $set: {
          status,
          submittedAt: now,
          submissionText: input.submissionText,
          attachmentUrl: input.attachmentUrl ?? '',
          deletedAt: null,
        },
      },
      { new: true, upsert: true, runValidators: true },
    ).lean();

    res.json({
      data: {
        assignmentId: String(assignment._id),
        status: saved.status,
        submittedAt: saved.submittedAt,
        submissionText: saved.submissionText,
        attachmentUrl: saved.attachmentUrl,
        marksObtained: saved.marksObtained ?? null,
        feedback: saved.feedback ?? '',
      },
    });
  } catch (error) {
    next(error);
  }
});

studentRouter.get('/results', async (_req, res, next) => {
  try {
    const profile = studentProfileFrom(res);
    const contractData = await fetchStudentExamContract(profile.studentId);
    res.json({ data: contractData });
  } catch (error) {
    next(error);
  }
});

studentRouter.get('/fees', async (_req, res, next) => {
  try {
    const profile = studentProfileFrom(res);
    const contractData = await fetchStudentFeeContract(profile.studentId);
    res.json({ data: contractData });
  } catch (error) {
    next(error);
  }
});
