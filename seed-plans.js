require('dotenv').config();
const mongoose = require('mongoose');
const Service = require('./models/Service');

const plans = [
  {
    name: 'Basic',
    category: 'Package',
    description: [
      'สำหรับธุรกิจเริ่มต้นและทีมขนาดเล็ก',
      'เครื่องมือจัดการธุรกิจพื้นฐาน',
      'ระบบจัดการโครงการ',
      'พื้นที่จัดเก็บข้อมูล',
      'Dashboard แสดงผลข้อมูลล'
    ].join('\n'),
    price: 399
  },
  {
    name: 'Standard',
    category: 'Package',
    description: [
      'สำหรับธุรกิจที่ต้องการเพิ่มประสิทธิภาพ',
      'ทุกฟีเจอร์จาก Basic',
      'ระบบ Cloud',
      'ระบบ Automation',
      'AI Assistant',
      'ระบบวิเคราะห์ข้อมูล'
    ].join('\n'),
    price: 899
  },
  {
    name: 'Premium',
    category: 'Package',
    description: [
      'สำหรับองค์กรที่ต้องการเทคโนโลยีขั้นสูง',
      'ทุกฟีเจอร์จาก Standard',
      'AI ขั้นสูง',
      'ระบบความปลอดภัยเพิ่มเติม',
      'การเชื่อมต่อ API',
      'โซลูชันเฉพาะองค์กร'
    ].join('\n'),
    price: 0
  }
];

async function seedPlans() {
  if (!process.env.MONGODB_URI) throw new Error('กรุณากำหนด MONGODB_URI ในไฟล์ .env');
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });

  for (const plan of plans) {
    await Service.updateOne(
      { name: plan.name, category: 'Package' },
      { $set: plan },
      { upsert: true, runValidators: true }
    );
  }

  console.log('แพ็กเกจ Basic, Standard และ Premium พร้อมใช้งานใน MongoDB');
}

seedPlans()
  .catch(error => {
    console.error('ไม่สามารถตั้งค่าแพ็กเกจได้:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  });
