import { model, Schema, type InferSchemaType } from 'mongoose';

const auditLogSchema = new Schema({
  action: { type: String, required: true, maxlength: 64, index: true },
  actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  actorLabel: { type: String, required: true, maxlength: 40 },
  targetId: { type: String, maxlength: 80 },
  targetLabel: { type: String, maxlength: 80 },
  summary: { type: String, required: true, maxlength: 240 },
  metadata: { type: Schema.Types.Mixed, default: {} },
}, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false });

auditLogSchema.index({ createdAt: -1 });
export type AuditLogRecord = InferSchemaType<typeof auditLogSchema>;
export const AuditLog = model('AuditLog', auditLogSchema);
