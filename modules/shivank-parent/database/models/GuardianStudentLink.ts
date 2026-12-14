import { model, Schema, type InferSchemaType } from 'mongoose';

export const GUARDIAN_RELATIONSHIPS = ['father', 'mother', 'legal_guardian', 'other'] as const;
export const VERIFICATION_STATUSES = ['pending', 'verified', 'rejected', 'revoked'] as const;
export const VERIFICATION_METHODS = ['admin_verified', 'admission_record', 'document_kyc'] as const;

const scopeSchema = new Schema({
  academics: { type: Boolean, default: true },
  attendance: { type: Boolean, default: true },
  results: { type: Boolean, default: true },
  fees: { type: Boolean, default: true },
  notifications: { type: Boolean, default: true },
  library: { type: Boolean, default: true },
}, { _id: false });

const guardianStudentLinkSchema = new Schema({
  parentProfileId: { type: String, required: true, trim: true, uppercase: true, maxlength: 80, index: true },
  parentUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  studentId: { type: String, required: true, trim: true, uppercase: true, maxlength: 80, index: true },
  relationship: { type: String, enum: GUARDIAN_RELATIONSHIPS, required: true },
  isPrimaryGuardian: { type: Boolean, default: false },
  verificationStatus: { type: String, enum: VERIFICATION_STATUSES, default: 'pending', index: true },
  verificationMethod: { type: String, enum: VERIFICATION_METHODS, default: 'admin_verified' },
  verifiedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  verifiedAt: { type: Date, default: null },
  verificationNote: { type: String, trim: true, maxlength: 300, default: '' },
  accessMode: { type: String, enum: ['read_only'], default: 'read_only', required: true },
  scopes: { type: scopeSchema, default: () => ({}) },
  deletedAt: { type: Date, default: null, index: true },
  deletedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  deletionReason: { type: String, trim: true, maxlength: 300, default: null },
}, { timestamps: true, versionKey: false });

guardianStudentLinkSchema.index(
  { parentProfileId: 1, studentId: 1 },
  { unique: true, partialFilterExpression: { deletedAt: null } },
);
guardianStudentLinkSchema.index({ studentId: 1, verificationStatus: 1, deletedAt: 1 });
guardianStudentLinkSchema.index({ parentUserId: 1, verificationStatus: 1, deletedAt: 1 });

export type GuardianRelationship = (typeof GUARDIAN_RELATIONSHIPS)[number];
export type GuardianVerificationStatus = (typeof VERIFICATION_STATUSES)[number];
export type GuardianVerificationMethod = (typeof VERIFICATION_METHODS)[number];
export type GuardianStudentLinkRecord = InferSchemaType<typeof guardianStudentLinkSchema>;
export const GuardianStudentLink = model('GuardianStudentLink', guardianStudentLinkSchema);
