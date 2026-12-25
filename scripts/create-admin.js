require('dotenv').config();
const crypto = require('crypto');
const { promisify } = require('util');
const mongoose = require('mongoose');
const User = require('../models/User');

const scrypt = promisify(crypto.scrypt);
const scryptOptions = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

async function createAdmin() {
  const email = typeof process.env.ADMIN_EMAIL === 'string'
    ? process.env.ADMIN_EMAIL.trim().toLowerCase()
    : '';
  const password = process.env.ADMIN_PASSWORD;
  if (!process.env.MONGODB_URI) throw new Error('กรุณากำหนด MONGODB_URI ในไฟล์ .env');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new Error('กรุณากำหนด ADMIN_EMAIL ให้ถูกต้อง');
  if (typeof password !== 'string' || password.length < 12 || password.length > 128) {
    throw new Error('ADMIN_PASSWORD ต้องมีความยาว 12–128 ตัวอักษร');
  }

  const salt = crypto.randomBytes(16);
  const key = await scrypt(password, salt, 64, scryptOptions);
  const passwordHash = `scrypt$16384$8$1$${salt.toString('hex')}$${key.toString('hex')}`;

  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    existingUser.fullName = existingUser.fullName || existingUser.username || 'System Administrator';
    existingUser.company = existingUser.company || 'ZHIJINGYI GROUP';
    existingUser.role = 'admin';
    existingUser.passwordHash = passwordHash;
    await existingUser.save();
  } else {
    await User.create({
      fullName: 'System Administrator',
      company: 'ZHIJINGYI GROUP',
      email,
      passwordHash,
      role: 'admin'
    });
  }

  console.log(existingUser ? 'อัปเดตบัญชีผู้ดูแลระบบแล้ว' : 'สร้างบัญชีผู้ดูแลระบบแล้ว');
}

createAdmin()
  .catch(error => {
    console.error('ไม่สามารถตั้งค่าบัญชีผู้ดูแลระบบได้:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
    delete process.env.ADMIN_PASSWORD;
  });
