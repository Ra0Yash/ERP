export type ParentScopeKey = 'academics' | 'attendance' | 'results' | 'fees' | 'notifications' | 'library';

export type CurrentActor = {
  id: string;
  loginId: string;
  displayName: string;
  studentId?: string;
  parentProfileId?: string;
  mustChangePassword: boolean;
  assignments: Array<{
    role: string;
    departmentId?: string;
    classId?: string;
    permissions: string[];
  }>;
};

export type VerifiedChildSummary = {
  linkId: string;
  studentId: string;
  rollNumber: string;
  fullName: string;
  departmentCode: string;
  departmentName: string;
  classId: string;
  semester: number;
  academicYear: string;
  program: string;
  avatarUrl: string;
  mentorName: string;
  relationship: 'father' | 'mother' | 'legal_guardian' | 'other';
  isPrimaryGuardian: boolean;
  verificationStatus: 'verified';
  accessMode: 'read_only';
  scopes: Record<ParentScopeKey, boolean>;
};

export type PendingLinkSummary = {
  linkId: string;
  studentId: string;
  relationship: string;
  verificationStatus: 'pending' | 'verified' | 'rejected' | 'revoked';
  verificationNote: string;
};

export type ParentContextData = {
  parentProfile: {
    parentProfileId: string;
    fullName: string;
    email: string;
    phone: string;
    alternatePhone: string;
    occupation: string;
    address: string;
    preferredContactMethod: string;
  };
  accessPolicy: {
    mode: 'read_only';
    notice: string;
  };
  verifiedChildren: VerifiedChildSummary[];
  pendingOrRestrictedLinks: PendingLinkSummary[];
  unreadNotifications: number;
};

export type ChildOverviewData = {
  student: {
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
    program: string;
    avatarUrl: string;
    mentorName: string;
    collegeEmail: string;
    status: 'active' | 'inactive' | 'graduated';
  };
  link: {
    linkId: string;
    relationship: string;
    isPrimaryGuardian: boolean;
    verificationStatus: string;
    verificationMethod: string;
    verifiedAt: string | null;
    accessMode: 'read_only';
    scopes: Record<ParentScopeKey, boolean>;
  };
  coGuardians: Array<{
    parentProfileId: string;
    fullName: string;
    relationship: string;
    isPrimaryGuardian: boolean;
    isSelf: boolean;
  }>;
  metrics: {
    enrolledCourses: number | null;
    overallAttendancePercent: number | null;
    attendedClasses: number | null;
    totalClasses: number | null;
    pendingAssignments: number | null;
    gradedAssignments: number | null;
    latestSgpa: number | null;
    latestCgpa: number | null;
    totalFeeDue: number | null;
    totalFeeBilled: number | null;
    totalFeePaid: number | null;
  };
  subjectAttendance: Array<{
    courseCode: string;
    courseTitle: string;
    attendedClasses: number;
    totalClasses: number;
    percentage: number;
  }>;
  lowAttendanceAlerts: Array<{
    courseCode: string;
    courseTitle: string;
    percentage: number;
  }>;
  upcomingExams: Array<{
    examCode: string;
    courseCode: string;
    courseTitle: string;
    examType: string;
    examDate: string;
    timeSlot: string;
    venue: string;
  }>;
  recentNotices: Array<{
    id: string;
    source: 'parent_notice' | 'campus_announcement';
    title: string;
    message: string;
    category: string;
    tone: string;
    publishedAt: string;
  }>;
};

export type ChildAttendanceData = {
  studentId: string;
  studentName: string;
  scope: 'semester' | 'month' | 'year';
  activeMonth: string;
  availableMonths: Array<{ month: string; label: string }>;
  semester: number;
  academicYear: string;
  overallPercentage: number | null;
  totalClasses: number;
  attendedClasses: number;
  subjects: Array<{
    id: string;
    semester: number;
    courseCode: string;
    courseTitle: string;
    totalClasses: number;
    attendedClasses: number;
    percentage: number | null;
    belowThreshold: boolean;
    recentLogs: Array<{ date: string; status: 'present' | 'absent' | 'late'; topic: string }>;
  }>;
  upcomingHolidays: Array<{
    id: string;
    title: string;
    date: string;
    holidayType: string;
    description: string;
  }>;
};

export type ChildAcademicsData = {
  studentId: string;
  studentName: string;
  classId: string;
  semester: number;
  academicYear: string;
  courses: Array<{
    id: string;
    courseCode: string;
    title: string;
    credits: number;
    facultyName: string;
    enrollmentStatus: string;
  }>;
  assignments: Array<{
    id: string;
    courseCode: string;
    courseTitle: string;
    title: string;
    dueDate: string;
    maxMarks: number;
    status: string;
    submittedAt: string | null;
    marksObtained: number | null;
    feedback: string;
  }>;
  timetable: {
    days: string[];
    slots: Array<{
      id: string;
      dayOfWeek: string;
      startTime: string;
      endTime: string;
      courseCode: string;
      courseTitle: string;
      facultyName: string;
      room: string;
      slotType: string;
    }>;
  };
};

export type ChildResultsData = {
  available: boolean;
  source: string;
  note: string;
  collegeLabel: string;
  readOnlyNotice: string;
  studentMeta: {
    studentId: string;
    rollNumber: string;
    fullName: string;
    program: string;
    departmentName: string;
    currentSemester: number;
  };
  semestersAvailable: number[];
  selectedSemester: string;
  upcomingExams: Array<{
    examCode: string;
    courseCode: string;
    courseTitle: string;
    examType: string;
    examDate: string;
    timeSlot: string;
    venue: string;
  }>;
  publishedResults: Array<{
    semester: number;
    academicYear: string;
    publishedAt: string;
    sgpa: number;
    cgpa: number;
    resultStatus: 'PASS' | 'WITHHELD' | 'SUPPLEMENTARY';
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
      status: 'PASS' | 'FAIL' | 'ABSENT';
    }>;
  }>;
  internalMarks: Array<{
    semester: number;
    courseCode: string;
    courseTitle: string;
    test1Marks: number;
    test2Marks: number;
    assignmentMarks: number;
    attendanceMarks: number;
    totalInternal: number;
    maxInternal: number;
  }>;
};

export type ChildFeesData = {
  available: boolean;
  source: string;
  note: string;
  readOnlyOnlyNotice: string;
  currency: 'INR';
  totalBilled: number;
  totalPaid: number;
  totalDue: number;
  studentMeta: {
    studentId: string;
    rollNumber: string;
    fullName: string;
    program: string;
    departmentName: string;
    semester: number;
  };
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

export type ChildLibraryData = {
  available: boolean;
  source: string;
  note: string;
  finePerDayInr: number;
  totalFineInr: number;
  books: Array<{
    issueId: string;
    isbn: string;
    bookTitle: string;
    author: string;
    issuedAt: string;
    dueDate: string;
    reissueCount: number;
    maxReissues: number;
    overdueDays: number;
    fineAmount: number;
    status: 'ISSUED' | 'OVERDUE' | 'RETURNED';
  }>;
};

export type ParentNotificationItem = {
  id: string;
  source: 'parent_notice' | 'campus_announcement';
  studentId: string | null;
  studentName: string;
  category: string;
  tone: 'info' | 'warning' | 'alert';
  title: string;
  message: string;
  publishedAt: string;
  acknowledged: boolean;
  canAcknowledge: boolean;
};

export type GuardianLinkAdminRow = {
  linkId: string;
  parentProfileId: string;
  parentLoginId: string;
  parentAccountStatus: string;
  parentName: string;
  parentPhone: string;
  parentEmail: string;
  studentId: string;
  studentRollNumber: string;
  studentName: string;
  studentClassId: string;
  studentDepartmentCode: string;
  relationship: string;
  isPrimaryGuardian: boolean;
  verificationStatus: 'pending' | 'verified' | 'rejected' | 'revoked';
  verificationMethod: string;
  verifiedAt: string | null;
  verificationNote: string;
  accessMode: 'read_only';
  scopes: Record<ParentScopeKey, boolean>;
  createdAt: string;
};

export type GuardianLinkCandidatesData = {
  students: Array<{
    studentId: string;
    rollNumber: string;
    fullName: string;
    departmentCode: string;
    classId: string;
    semester: number;
  }>;
  parents: Array<{
    parentProfileId: string;
    fullName: string;
    phone: string;
    email: string;
  }>;
};

export type ChildSummaryCardItem = {
  studentId: string;
  rollNumber: string;
  fullName: string;
  departmentCode: string;
  departmentName: string;
  classId: string;
  semester: number;
  academicYear: string;
  program: string;
  mentorName: string;
  relationship: string;
  isPrimaryGuardian: boolean;
  scopes: Record<ParentScopeKey, boolean>;
  attendancePercent: number | null;
  latestSgpa: number | null;
  latestCgpa: number | null;
  totalFeeDue: number | null;
};

export type GuardianInquiryItem = {
  id: string;
  studentId: string;
  studentName: string;
  studentRollNumber: string;
  studentClassId: string;
  category: 'academic_progress' | 'attendance_clarification' | 'fee_clarification' | 'ptm_request' | 'general';
  subject: string;
  message: string;
  preferredMeetingDate: string | null;
  status: 'open' | 'in_review' | 'resolved' | 'closed';
  staffResponse: string;
  respondedByLabel: string;
  respondedAt: string | null;
  createdAt: string;
};

export type ScopedGuardianInquiryItem = {
  id: string;
  parentProfileId: string;
  parentName: string;
  parentPhone: string;
  studentId: string;
  studentName: string;
  studentClassId: string;
  category: string;
  subject: string;
  message: string;
  preferredMeetingDate: string | null;
  status: 'open' | 'in_review' | 'resolved' | 'closed';
  staffResponse: string;
  respondedByLabel: string;
  respondedAt: string | null;
  createdAt: string;
};

/**
 * Purpose: Send a JSON request to the Parent Portal or Auth API with credentials and CSRF header when mutating.
 * Inputs: API path (relative to /api), CSRF token, and optional Fetch RequestInit.
 * Outputs: Unwrapped JSON envelope data payload typed as T.
 * Side Effects: Performs network fetch to backend API.
 */
export async function parentRequest<T>(path: string, csrf: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase();
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && csrf) headers.set('X-CSRF-Token', csrf);
  const response = await fetch(`/api${path}`, { ...init, method, headers, credentials: 'include' });
  const body = (await response.json().catch(() => ({}))) as { data?: T; error?: string; message?: string };
  if (!response.ok) {
    throw new Error(body.error || body.message || `Request failed (${response.status})`);
  }
  return body.data as T;
}

/**
 * Purpose: Format an ISO date string into a readable short date label for parent portal tables and cards.
 * Inputs: ISO date string or null/undefined.
 * Outputs: Formatted date string or em-dash fallback.
 * Side Effects: None.
 */
export function formatParentDate(value: string | null | undefined): string {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}
