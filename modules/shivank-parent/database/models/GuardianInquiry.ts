import { model, Schema, type InferSchemaType } from 'mongoose';

export const INQUIRY_CATEGORIES = [
  'academic_progress',
  'attendance_clarification',
  'fee_clarification',
  'ptm_request',
  'general',
] as const;

export const INQUIRY_STATUSES = ['open', 'in_review', 'resolved', 'closed'] as const;

const guardianInquirySchema = new Schema({
  parentProfileId: { type: String, required: true, trim: true, uppercase: true, maxlength: 80, index: true },
  parentUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  studentId: { type: String, required: true, trim: true, uppercase: true, maxlength: 80, index: true },
  category: { type: String, enum: INQUIRY_CATEGORIES, default: 'general', index: true },
  subject: { type: String, required: true, trim: true, maxlength: 160 },
  message: { type: String, required: true, trim: true, maxlength: 1200 },
  preferredMeetingDate: { type: Date, default: null },
  status: { type: String, enum: INQUIRY_STATUSES, default: 'open', index: true },
  staffResponse: { type: String, trim: true, maxlength: 1000, default: '' },
  respondedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  respondedByLabel: { type: String, trim: true, maxlength: 40, default: '' },
  respondedAt: { type: Date, default: null },
  deletedAt: { type: Date, default: null, index: true },
}, { timestamps: true, versionKey: false });

guardianInquirySchema.index({ studentId: 1, status: 1, createdAt: -1 });
guardianInquirySchema.index({ parentProfileId: 1, createdAt: -1 });

export type GuardianInquiryCategory = (typeof INQUIRY_CATEGORIES)[number];
export type GuardianInquiryStatus = (typeof INQUIRY_STATUSES)[number];
export type GuardianInquiryRecord = InferSchemaType<typeof guardianInquirySchema>;
export const GuardianInquiry = model('GuardianInquiry', guardianInquirySchema);
