import mongoose from 'mongoose';

export type UpcomingExamItem = {
  examCode: string;
  courseCode: string;
  courseTitle: string;
  examType: string;
  examDate: string;
  timeSlot: string;
  venue: string;
};

export type ExamSubjectGrade = {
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
};

export type SemesterResultItem = {
  semester: number;
  academicYear: string;
  publishedAt: string;
  sgpa: number;
  cgpa: number;
  resultStatus: 'PASS' | 'WITHHELD' | 'SUPPLEMENTARY';
  subjects: ExamSubjectGrade[];
};

export type StudentExamContractPayload = {
  available: boolean;
  source: 'nishta-exam-live' | 'nishta-exam-contract-snapshot' | 'unavailable';
  note: string;
  upcomingExams: UpcomingExamItem[];
  publishedResults: SemesterResultItem[];
};

export type FeeLineItem = {
  invoiceNo: string;
  semester: number;
  title: string;
  dueDate: string;
  amount: number;
  paidAmount: number;
  balanceAmount: number;
  status: 'PAID' | 'PARTIAL' | 'DUE';
};

export type FeeReceiptItem = {
  receiptNo: string;
  invoiceNo: string;
  issuedAt: string;
  amount: number;
  mode: string;
  remarks: string;
};

export type StudentFeeContractPayload = {
  available: boolean;
  source: 'yash-finance-live' | 'yash-finance-contract-snapshot' | 'unavailable';
  note: string;
  readOnlyOnlyNotice: string;
  currency: 'INR';
  totalBilled: number;
  totalPaid: number;
  totalDue: number;
  invoices: FeeLineItem[];
  receipts: FeeReceiptItem[];
};

export interface ExamContractProvider {
  getStudentExamSummary(studentId: string): Promise<StudentExamContractPayload>;
}

export interface FinanceContractProvider {
  getStudentFeeSummary(studentId: string): Promise<StudentFeeContractPayload>;
}

let liveExamProvider: ExamContractProvider | null = null;
let liveFinanceProvider: FinanceContractProvider | null = null;

export function registerExamContractProvider(provider: ExamContractProvider) {
  liveExamProvider = provider;
}

export function registerFinanceContractProvider(provider: FinanceContractProvider) {
  liveFinanceProvider = provider;
}

export async function fetchStudentExamContract(studentId: string): Promise<StudentExamContractPayload> {
  if (liveExamProvider) return liveExamProvider.getStudentExamSummary(studentId);

  const db = mongoose.connection.db;
  if (db) {
    const snapshot = await db
      .collection<{
        studentId: string;
        upcomingExams?: UpcomingExamItem[];
        publishedResults?: SemesterResultItem[];
      }>('student_exam_contract_snapshots')
      .findOne({ studentId: studentId.toUpperCase() });

    if (snapshot) {
      return {
        available: true,
        source: 'nishta-exam-contract-snapshot',
        note: 'Read-only examination schedule and published results loaded via the nishta-exam data contract.',
        upcomingExams: snapshot.upcomingExams ?? [],
        publishedResults: snapshot.publishedResults ?? [],
      };
    }
  }

  return {
    available: false,
    source: 'unavailable',
    note: 'Examination Portal (nishta-exam) has not published records for this student yet.',
    upcomingExams: [],
    publishedResults: [],
  };
}

export async function fetchStudentFeeContract(studentId: string): Promise<StudentFeeContractPayload> {
  if (liveFinanceProvider) return liveFinanceProvider.getStudentFeeSummary(studentId);

  const db = mongoose.connection.db;
  if (db) {
    const snapshot = await db
      .collection<{
        studentId: string;
        totalBilled?: number;
        totalPaid?: number;
        totalDue?: number;
        invoices?: FeeLineItem[];
        receipts?: FeeReceiptItem[];
      }>('student_finance_contract_snapshots')
      .findOne({ studentId: studentId.toUpperCase() });

    if (snapshot) {
      return {
        available: true,
        source: 'yash-finance-contract-snapshot',
        note: 'Read-only fee ledger and receipts loaded via the yash-finance data contract.',
        readOnlyOnlyNotice: 'Online fee payments are disabled in the Student Portal. Contact the Accounts Office for transactions.',
        currency: 'INR',
        totalBilled: snapshot.totalBilled ?? 0,
        totalPaid: snapshot.totalPaid ?? 0,
        totalDue: snapshot.totalDue ?? 0,
        invoices: snapshot.invoices ?? [],
        receipts: snapshot.receipts ?? [],
      };
    }
  }

  return {
    available: false,
    source: 'unavailable',
    note: 'Finance Portal (yash-finance) has not published a fee ledger for this student yet.',
    readOnlyOnlyNotice: 'Online fee payments are disabled in the Student Portal. Contact the Accounts Office for transactions.',
    currency: 'INR',
    totalBilled: 0,
    totalPaid: 0,
    totalDue: 0,
    invoices: [],
    receipts: [],
  };
}
