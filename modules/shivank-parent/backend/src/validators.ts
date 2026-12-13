import { z } from 'zod';
import {
  GUARDIAN_RELATIONSHIPS,
  VERIFICATION_METHODS,
  VERIFICATION_STATUSES,
} from '../../database/models/GuardianStudentLink.js';
import { CONTACT_METHODS } from '../../database/models/ParentProfile.js';

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier format.');
export const studentIdParamSchema = z.string().trim().min(2).max(80).transform((value) => value.toUpperCase());

export const attendanceQuerySchema = z.object({
  scope: z.enum(['semester', 'month', 'year']).default('semester'),
  month: z.string().trim().max(12).optional().default(''),
});

export const resultsQuerySchema = z.object({
  semester: z.string().trim().max(12).optional().default('all'),
});

export const notificationsQuerySchema = z.object({
  studentId: z.string().trim().max(80).optional().default('all'),
  category: z.enum(['all', 'academic', 'attendance', 'exam', 'fee', 'general']).default('all'),
});

export const scopesPatchSchema = z.object({
  academics: z.boolean().optional(),
  attendance: z.boolean().optional(),
  results: z.boolean().optional(),
  fees: z.boolean().optional(),
  notifications: z.boolean().optional(),
  library: z.boolean().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, 'Provide at least one scope flag to update.');

export const provisionParentSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter the guardian full name.').max(120),
  email: z.string().trim().email('Enter a valid email address.').max(254).or(z.literal('')).optional(),
  phone: z.string().trim().regex(/^[+\d\s()-]{7,20}$/, 'Enter a valid guardian phone number.'),
  alternatePhone: z.string().trim().regex(/^[+\d\s()-]{7,20}$/, 'Enter a valid alternate phone number.').or(z.literal('')).optional(),
  occupation: z.string().trim().max(120).optional().default(''),
  address: z.string().trim().max(300).optional().default(''),
  preferredContactMethod: z.enum(CONTACT_METHODS).default('in_app'),
  studentId: z.string().trim().min(2).max(80).transform((value) => value.toUpperCase()),
  relationship: z.enum(GUARDIAN_RELATIONSHIPS),
  isPrimaryGuardian: z.boolean().default(false),
  verificationStatus: z.enum(['pending', 'verified']).default('verified'),
  verificationMethod: z.enum(VERIFICATION_METHODS).default('admin_verified'),
  verificationNote: z.string().trim().max(300).optional().default(''),
}).strict();

export const createGuardianLinkSchema = z.object({
  parentProfileId: z.string().trim().min(2).max(80).transform((value) => value.toUpperCase()),
  studentId: z.string().trim().min(2).max(80).transform((value) => value.toUpperCase()),
  relationship: z.enum(GUARDIAN_RELATIONSHIPS),
  isPrimaryGuardian: z.boolean().default(false),
  verificationStatus: z.enum(['pending', 'verified']).default('verified'),
  verificationMethod: z.enum(VERIFICATION_METHODS).default('admin_verified'),
  verificationNote: z.string().trim().max(300).optional().default(''),
}).strict();

export const verifyGuardianLinkSchema = z.object({
  verificationStatus: z.enum(VERIFICATION_STATUSES),
  verificationMethod: z.enum(VERIFICATION_METHODS).optional(),
  verificationNote: z.string().trim().max(300).optional().default(''),
}).strict();

export const guardianLinksListQuerySchema = z.object({
  status: z.enum(['all', ...VERIFICATION_STATUSES]).default('all'),
  q: z.string().trim().max(80).optional().default(''),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});
