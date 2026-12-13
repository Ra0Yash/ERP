import { model, Schema } from 'mongoose';

const adminSettingSchema = new Schema({
  key: { type: String, required: true, unique: true, maxlength: 80 },
  value: { type: Schema.Types.Mixed, required: true },
  updatedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true, versionKey: false });

export const AdminSetting = model('AdminSetting', adminSettingSchema);
