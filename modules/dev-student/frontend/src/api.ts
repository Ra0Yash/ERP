export type StudentAssignmentItem = {
  role: string;
  departmentId?: string;
  classId?: string;
};

export type CurrentActor = {
  id: string;
  loginId: string;
  displayName: string;
  studentId?: string;
  assignments: StudentAssignmentItem[];
  mustChangePassword: boolean;
};

export type StudentProfileData = {
  _id: string;
  studentId: string;
  rollNumber: string;
  fullName: string;
  departmentId: string;
  departmentCode: string;
  departmentName: string;
  classId: string;
  semester: number;
  academicYear: string;
  admissionBatch: string;
  mentorName: string;
  collegeEmail: string;
  phone: string;
  alternateEmail: string;
  guardianContactName: string;
  guardianPhone: string;
  currentAddress: string;
  status: 'active' | 'inactive' | 'graduated';
};

export type TimetableSlotItem = {
  id: string;
  dayOfWeek: 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT';
  startTime: string;
  endTime: string;
  courseCode: string;
  courseTitle: string;
  facultyName: string;
  room: string;
  slotType: 'lecture' | 'lab' | 'tutorial';
};

export type DashboardResponse = {
  profile: {
    studentId: string;
    rollNumber: string;
    fullName: string;
    departmentCode: string;
    departmentName: string;
    classId: string;
    semester: number;
    academicYear: string;
    mentorName: string;
  };
  metrics: {
    enrolledCourses: number;
    overallAttendancePercent: number | null;
    attendedClasses: number;
    totalClasses: number;
    pendingAssignments: number;
    upcomingExamsCount: number;
  };
  activeDay: string;
  todaySchedule: TimetableSlotItem[];
  upcomingAssignments: Array<{ id: string; courseCode: string; title: string; dueDate: string }>;
  upcomingExams: Array<{
    examCode: string;
    courseCode: string;
    courseTitle: string;
    examType: string;
    examDate: string;
    timeSlot: string;
    venue: string;
  }>;
  announcements: Array<{
    id: string;
    title: string;
    message: string;
    category: string;
    tone: 'info' | 'warning';
    publishedAt: string;
  }>;
};

export type AttendanceResponse = {
  semester: number;
  overallPercentage: number | null;
  totalClasses: number;
  attendedClasses: number;
  subjects: Array<{
    id: string;
    courseCode: string;
    courseTitle: string;
    totalClasses: number;
    attendedClasses: number;
    percentage: number | null;
    recentLogs: Array<{ date: string; status: 'present' | 'absent' | 'late'; topic: string }>;
  }>;
};

export type TimetableResponse = {
  classId: string;
  semester: number;
  days: Array<'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT'>;
  slots: TimetableSlotItem[];
};

export type CoursesResponse = {
  semester: number;
  courses: Array<{
    id: string;
    courseCode: string;
    title: string;
    credits: number;
    facultyName: string;
    syllabusUrl: string;
    materials: Array<{ title: string; url: string; kind: 'notes' | 'slides' | 'lab' | 'reference' }>;
    enrollmentStatus: string;
  }>;
  assignments: Array<{
    id: string;
    courseCode: string;
    courseTitle: string;
    title: string;
    description: string;
    dueDate: string;
    maxMarks: number;
    resourceUrl: string;
    submission: {
      status: 'pending' | 'submitted' | 'graded' | 'late';
      submittedAt: string | null;
      submissionText: string;
      attachmentUrl: string;
      marksObtained: number | null;
      feedback: string;
    };
  }>;
};

export type ResultsResponse = {
  available: boolean;
  source: string;
  note: string;
  upcomingExams: DashboardResponse['upcomingExams'];
  publishedResults: Array<{
    semester: number;
    academicYear: string;
    publishedAt: string;
    sgpa: number;
    cgpa: number;
    resultStatus: string;
    subjects: Array<{
      courseCode: string;
      courseTitle: string;
      credits: number;
      internalMarks: number;
      externalMarks: number;
      totalMarks: number;
      maxMarks: number;
      grade: string;
      gradePoints: number;
      status: string;
    }>;
  }>;
};

export type FeesResponse = {
  available: boolean;
  source: string;
  note: string;
  readOnlyOnlyNotice: string;
  currency: string;
  totalBilled: number;
  totalPaid: number;
  totalDue: number;
  invoices: Array<{
    invoiceNo: string;
    semester: number;
    title: string;
    dueDate: string;
    amount: number;
    paidAmount: number;
    balanceAmount: number;
    status: 'PAID' | 'PARTIAL' | 'DUE';
  }>;
  receipts: Array<{
    receiptNo: string;
    invoiceNo: string;
    issuedAt: string;
    amount: number;
    mode: string;
    remarks: string;
  }>;
};

export class ApiHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function studentRequest<T>(path: string, csrf: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase();
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && csrf) headers.set('X-CSRF-Token', csrf);

  const response = await fetch(`/api${path}`, { ...init, method, headers, credentials: 'include' });
  const body = (await response.json().catch(() => ({}))) as { data?: T; error?: string; message?: string };
  if (!response.ok) {
    throw new ApiHttpError(response.status, body.error || body.message || `Request failed (${response.status})`);
  }
  return body.data as T;
}

export function formatShortDate(value: string | null | undefined): string {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatCurrencyInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}
