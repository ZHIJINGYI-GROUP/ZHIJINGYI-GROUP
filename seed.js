require('dotenv').config();
const mongoose = require('mongoose');
const Service = require('./models/Service');
const sampleServices = [
  { name: 'AI Business Assistant', category: 'AI', description: 'ระบบช่วยวิเคราะห์ข้อมูลและสนับสนุนการตัดสินใจทางธุรกิจ', price: 899 },
  { name: 'Cloud Workspace', category: 'Cloud', description: 'พื้นที่ทำงานและจัดเก็บข้อมูลบนระบบคลาวด์', price: 699 },
  { name: 'Business Management', category: 'Business Management', description: 'เครื่องมือจัดการข้อมูล โครงการ และกระบวนการทำงาน', price: 599 },
  { name: 'Software Starter', category: 'Software', description: 'ชุดเครื่องมือซอฟต์แวร์พื้นฐานสำหรับธุรกิจเริ่มต้น', price: 399 },
  { name: 'Cybersecurity Monitor', category: 'Cybersecurity', description: 'ระบบติดตามและแจ้งเตือนความเสี่ยงด้านความปลอดภัย', price: 1199 }
];
async function seed() {
  if (!process.env.MONGODB_URI) throw new Error('กรุณากำหนด MONGODB_URI ในไฟล์ .env');
  await mongoose.connect(process.env.MONGODB_URI);
  await Service.deleteMany({});
  await Service.insertMany(sampleServices);
  console.log('เพิ่มข้อมูลตัวอย่าง 5 รายการเรียบร้อย');
  await mongoose.disconnect();
}
seed().catch(async error => { console.error(error); await mongoose.disconnect(); process.exit(1); });
