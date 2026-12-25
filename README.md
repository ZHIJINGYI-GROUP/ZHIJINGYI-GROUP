# ZHIJINGYI GROUP — Full Stack Mini Project

ระบบตัวอย่างจัดการแพ็กเกจและบริการของ ZHIJINGYI GROUP พัฒนาด้วย HTML, CSS, Bootstrap 5, JavaScript, Node.js, Express, MongoDB และ Mongoose

## ความต้องการก่อนเริ่ม
- Node.js รุ่น LTS
- MongoDB ที่ใช้งานได้ (MongoDB Community หรือ MongoDB Atlas)
- npm

## วิธีติดตั้งและรัน
1. แตกไฟล์ ZIP และเปิด Terminal ในโฟลเดอร์โปรเจกต์
2. ติดตั้งแพ็กเกจ:
   ```bash
   npm install
   ```
4. เปิด `.env` และกำหนด MongoDB connection string ของตนเอง เช่น MongoDB ในเครื่อง:
   ```env
   PORT=3000
   MONGODB_URI=mongodb://127.0.0.1:27017/zhijingyi_group
   ```
   หากใช้ MongoDB Atlas ให้นำ connection string จากหน้า Atlas มาใส่แทน ห้ามเผยแพร่ไฟล์ `.env` หรือรหัสผ่านขึ้น GitHub
5. (ทางเลือก) เพิ่มข้อมูลตัวอย่าง 5 รายการ:
   ```bash
   npm run seed
   ```
   คำสั่งนี้ลบข้อมูลใน collection `services` ก่อนเพิ่มข้อมูลตัวอย่างใหม่ จึงควรใช้กับฐานข้อมูลทดสอบเท่านั้น
6. เริ่ม Server:
   ```bash
   npm start
   ```
7. เปิด `http://localhost:3000`

## หน้าเว็บ
- `/` หรือ `/index.html` — หน้าแรก
- `/register.html` — สร้างบัญชีและเลือกแพ็กเกจจากรายการ Package ใน MongoDB
- `/login.html` — หน้าเข้าสู่ระบบเดียวสำหรับลูกค้าและ Admin
- `/account.html` — บัญชีลูกค้าและประวัติคำสั่งซื้อ (ต้องเข้าสู่ระบบ)
- `/services.html` — หน้าแรกหลัง Admin เข้าสู่ระบบ ใช้จัดการ Service List (ต้องเป็น Admin)
- `/admin.html` — ตรวจสอบคำสั่งซื้อทั้งหมด; เปิดจากปุ่มในหน้า Service List (ต้องเป็น Admin)
- `/team.html` — ข้อมูลทีม
- `/services.html` — Service List สำหรับ Admin เท่านั้น
- `/service-create.html`, `/service-update.html?id=SERVICE_ID`, `/service-delete.html` — จัดการ Service List สำหรับ Admin เท่านั้น

ทุกหน้าจัดการอ่านและเขียนข้อมูลผ่าน REST API ใน Express โดยใช้ Mongoose เชื่อมต่อ MongoDB ตาม `MONGODB_URI` ในไฟล์ `.env` หากเชื่อมต่อไม่สำเร็จ ให้ตรวจสอบสถานะ MongoDB, connection string และการอนุญาต IP ใน MongoDB Atlas

หน้า PRICE LIST ใช้แพ็กเกจหมวด `Package` ส่วนหน้าลงทะเบียนโหลดบริการทั้งหมดจาก Service List และรีเฟรชรายการเมื่อเปิดหน้า/ทุก 15 วินาที ลูกค้าสมัครแล้วระบบสร้างคำสั่งซื้อสถานะ `pending` ให้อัตโนมัติ ลูกค้าดูคำสั่งซื้อของตนได้ใน `/account.html`; Admin ดูและเปลี่ยนสถานะได้ใน `/admin.html` รหัสผ่านเก็บเป็น hash และ session เก็บใน MongoDB collection `sessions`

### สร้างบัญชี Admin
ตั้งค่า `SESSION_SECRET` ใน `.env` (สุ่มค่าอย่างน้อย 32 ตัวอักษร) แล้วเปิด PowerShell ในโฟลเดอร์ `zhi_new` เพื่อสร้างหรืออัปเกรดบัญชีเป็น Admin โดยป้อนรหัสผ่านแบบซ่อน:
```powershell
$email = Read-Host "Admin email"
$securePassword = Read-Host "Admin password (12+ characters)" -AsSecureString
$passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
try {
  $env:ADMIN_EMAIL = $email
  $env:ADMIN_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
  npm run create-admin
} finally {
  Remove-Item Env:ADMIN_EMAIL, Env:ADMIN_PASSWORD -ErrorAction SilentlyContinue
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
}
```
คำสั่งนี้สร้างหรือกำหนด role `admin` ให้บัญชีที่ระบุโดยตรงใน MongoDB; หน้า Register ไม่รับ role จากลูกค้า

## REST API
Base URL: `http://localhost:3000/api/services`

| Method | Endpoint | คำอธิบาย | Body |
|---|---|---|---|
| GET | `/api/services` | ดูบริการทั้งหมด | — |
| GET | `/api/services/:id` | ดูบริการตาม ID | — |
| POST | `/api/services` | เพิ่มบริการ | JSON |
| PUT | `/api/services/:id` | แก้ไขบริการตาม ID | JSON |
| DELETE | `/api/services/:id` | ลบบริการตาม ID | — |
| POST | `/api/users/register` | สร้างบัญชีพร้อมแพ็กเกจที่เลือก | JSON |
| POST | `/api/auth/login` | เข้าสู่ระบบและสร้าง session | JSON |
| POST | `/api/auth/logout` | ออกจากระบบ | — |
| GET | `/api/auth/me` | ดูบัญชีที่เข้าสู่ระบบ | — |
| GET | `/api/orders` | ลูกค้าดูคำสั่งซื้อของตน; Admin ดูทั้งหมด | — |
| POST | `/api/orders` | ลูกค้าสั่งบริการเพิ่ม | JSON |
| PATCH | `/api/orders/:id/status` | Admin เปลี่ยนสถานะคำสั่งซื้อ | JSON |

ตัวอย่าง JSON สำหรับ POST และ PUT:
```json
{
  "name": "AI Business Assistant",
  "category": "AI",
  "description": "ระบบช่วยวิเคราะห์ข้อมูลธุรกิจ",
  "price": 899
}
```

## โครงสร้างโฟลเดอร์
```text
zhijingyi-group/
├── models/
│   ├── Service.js
│   ├── Order.js
│   └── User.js
├── public/
│   ├── css/style.css
│   ├── registration-page-10/ (CSS and fonts)
│   ├── js/services.js
│   ├── js/price-list.js
│   ├── js/register.js
│   ├── js/login.js
│   ├── js/account.js
│   ├── js/admin.js
│   ├── js/service-form.js
│   ├── login.html
│   ├── account.html
│   ├── admin.html
│   ├── register.html
│   ├── index.html
│   ├── team.html
│   ├── services.html
│   ├── service-form.html
│   └── รูปภาพประกอบ
├── .env.example
├── .gitignore
├── package.json
├── seed.js
├── seed-plans.js
├── scripts/create-admin.js
└── server.js
```

## การทดสอบที่ต้องทำก่อนส่ง
- ทดสอบ GET, POST, PUT และ DELETE ด้วย Postman ให้ครบ
- เพิ่มข้อมูลจากหน้าเว็บ แล้วตรวจสอบใน MongoDB collection `services`
- Restart Server แล้วตรวจสอบว่าข้อมูลยังอยู่
- ทดสอบหน้าเว็บบนมือถือและคอมพิวเตอร์
- ถ่ายภาพหลักฐาน Postman ทั้ง 4 Method และภาพ collection ที่มีข้อมูลอย่างน้อย 5 รายการ

## หมายเหตุสำหรับทีม
แก้ไข README เพิ่มชื่อสมาชิกและหน้าที่จริงของสมาชิกทุกคนก่อนส่งงาน และให้สมาชิกทุกคน commit งานของตนเองใน GitHub Repository เดียวกัน



สมาชิกและหน้าที่
6840011054 นายณัฐภัทร พรมประเสริฐ  หน้าที่ ประสานงานโปรเจกต์ ,รวมงาน และ ทดสอบระบบ

6840011160 นายเกียรติยศ สมสะอาด หน้าที่ พัฒนา Backend และ REST API

6840010881 นางสาวดวงตะวัง นาหมึด หน้าที่ ระบบ UX/UI แบบ Responsive และเอกสารประกอบ

6840011143 นายพุฒิโชค แสงแก้ว หน้าที่ พัฒนา Frontend  ฐานข้อมูล ทดสอบ และเอกสารประกอบ

