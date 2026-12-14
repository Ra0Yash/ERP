import { model, Schema, type InferSchemaType } from 'mongoose';

export const PARENT_NOTIFICATION_CATEGORIES = ['academic', 'attendance', 'exam', 'fee', 'general'] as const;
export const PARENT_NOTIFICATION_TONES = ['info', 'warning', 'alert'] as const;

const parentNotificationSchema = new Schema({
  studentId: { type: String, trim: true, uppercase: true, maxlength: 80, default: null, index: true },
  parentProfileId: { type: String, trim: true, uppercase: true, maxlength: 80, default: null, index: true },
  category: { type: String, enum: PARENT_NOTIFICATION_CATEGORIES, default: 'general', index: true },
  tone: { type: String, enum: PARENT_NOTIFICATION_TONES, default: 'info' },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  message: { type: String, required: true, trim: true, maxlength: 800 },
  publishedAt: { type: Date, default: () => new Date(), index: true },
  acknowledgedByParentIds: { type: [String], default: [] },
  deletedAt: { type: Date, default: null, index: true },
}, { timestamps: true, versionKey: false });

parentNotificationSchema.index({ studentId: 1, publishedAt: -1, deletedAt: 1 });

export type ParentNotificationRecord = InferSchemaType<typeof parentNotificationSchema>;
export const ParentNotification = model('ParentNotification', parentNotificationSchema);
