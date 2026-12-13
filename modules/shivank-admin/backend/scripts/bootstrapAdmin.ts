import { loadEnvFile } from 'node:process';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { User } from '../../database/models/User.js';

loadEnvFile();

const loginId = process.env.BOOTSTRAP_ADMIN_LOGIN?.trim().toUpperCase();
const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI must be set.');
if (!loginId || !password) throw new Error('Set BOOTSTRAP_ADMIN_LOGIN and BOOTSTRAP_ADMIN_PASSWORD for this one-time setup command.');
if (password.length < 16) throw new Error('Bootstrap password must be at least 16 characters.');

await mongoose.connect(process.env.MONGODB_URI);
try {
  if (await User.exists({ 'assignments.role': 'IT_CELL_ADMIN', deletedAt: null })) throw new Error('An IT Cell administrator already exists. Bootstrap will not create another one.');
  await User.create({ loginId, displayName: 'IT Cell Administrator', passwordHash: await bcrypt.hash(password, 12), status: 'active', mustChangePassword: false, assignments: [{ role: 'IT_CELL_ADMIN', permissions: ['admin:manage'] }] });
  console.log(`Initial IT Cell administrator created with login ID ${loginId}. Password was not printed.`);
} finally { await mongoose.disconnect(); }
