import { model, Schema, type InferSchemaType } from 'mongoose';

export const CONTACT_METHODS = ['in_app', 'email', 'phone'] as const;

const parentProfileSchema = new Schema({
  parentProfileId: { type: String, required: true, unique: true, trim: true, uppercase: true, maxlength: 80 },
  userId: { type: Schema.Types.ObjectId, ref: 'User', unique: true, sparse: true },
  fullName: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, trim: true, lowercase: true, maxlength: 254, default: '' },
  phone: { type: String, required: true, trim: true, maxlength: 20 },
  alternatePhone: { type: String, trim: true, maxlength: 20, default: '' },
  occupation: { type: String, trim: true, maxlength: 120, default: '' },
  address: { type: String, trim: true, maxlength: 300, default: '' },
  preferredContactMethod: { type: String, enum: CONTACT_METHODS, default: 'in_app' },
  status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
  deletedAt: { type: Date, default: null, index: true },
  deletedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  deletionReason: { type: String, trim: true, maxlength: 300, default: null },
}, { timestamps: true, versionKey: false });

parentProfileSchema.index({ status: 1, deletedAt: 1 });

export type ParentProfileRecord = InferSchemaType<typeof parentProfileSchema>;
export const ParentProfile = model('ParentProfile', parentProfileSchema);
