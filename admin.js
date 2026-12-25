const router = require('express').Router();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');

const CATEGORIES = ['Shirt', 'T-shirt', 'Pants', 'Jacket', 'Accessories'];
const failedLogins = new Map();   // IP -> เวลาที่ล็อกอินพลาด (กันเดารหัส: 10 ครั้ง / 15 นาที)
function tooManyAttempts(ip) {
  const recent = (failedLogins.get(ip) || []).filter(t => Date.now() - t < 15 * 60 * 1000);
  failedLogins.set(ip, recent);
  return recent.length >= 10;
}

function requireAdmin(req, res, next) {
  if (!req.session.isAdmin) return res.redirect('/admin/login');
  next();
}

// ---- อัปโหลดรูปสินค้า เก็บไว้ที่ public/uploads ----
const UPLOAD_DIR = path.join(__dirname, '../public/uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
const IMAGE_TYPES = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' };
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, Date.now() + '-' + Math.round(Math.random() * 1e6) + IMAGE_TYPES[file.mimetype])
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => IMAGE_TYPES[file.mimetype]
    ? cb(null, true)
    : cb(new Error('รองรับเฉพาะไฟล์ JPG, PNG, WEBP, GIF'))
}).single('image');

function uploadImage(req, res, next) {
  upload(req, res, err => {
    if (!err) return next();
    const error = err.code === 'LIMIT_FILE_SIZE' ? 'รูปต้องมีขนาดไม่เกิน 5 MB' : err.message;
    const product = { ...req.body, _id: req.params.id };
    res.status(400).render('admin/form', { product, error });
  });
}

// ลบไฟล์ที่เพิ่งอัปโหลด ถ้าข้อมูลอื่นในฟอร์มไม่ผ่าน
function removeUpload(req) {
  if (req.file) fs.unlink(req.file.path, () => {});
}

function formProduct(body) {
  body = body || {};
  const price = Number(body.price), stock = Number(body.stock);
  const gender = [].concat(body.gender || []).filter(g => ['Men', 'Women'].includes(g));
  if (!body.name?.trim() || !Number.isFinite(price) || price < 0 ||
      !Number.isInteger(stock) || stock < 0 || !CATEGORIES.includes(body.category)) return null;
  const imageUrl = String(body.imageUrl || '').trim();
  return {
    name: body.name.trim().slice(0, 100),
    description: String(body.description || '').trim().slice(0, 500),
    category: body.category,
    gender: gender.length ? gender : ['Men', 'Women'],
    price, stock,
    imageUrl: /^(\/|https?:\/\/)/.test(imageUrl) ? imageUrl : ''
  };
}

router.get('/login', (req, res) => res.render('admin/login', { error: null }));
router.post('/login', async (req, res) => {
  if (tooManyAttempts(req.ip)) return res.status(429).render('admin/login', { error: 'พยายามเข้าสู่ระบบมากเกินไป กรุณารอ 15 นาที' });
  const email = String(req.body?.email || '').toLowerCase();
  const user = await User.findOne({ email });
  if (!user || !(await bcrypt.compare(String(req.body?.password || ''), user.passwordHash))) {
    failedLogins.get(req.ip).push(Date.now());
    return res.status(401).render('admin/login', { error: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' });
  }
  req.session.regenerate(err => {
    if (err) return res.status(500).send('Session error');
    req.session.isAdmin = user.role === 'admin';
    res.redirect('/admin');
  });
});
router.post('/logout', requireAdmin, (req, res) => req.session.destroy(() => res.redirect('/')));

router.get('/', requireAdmin, async (req, res) => {
  const q = String(req.query.q || '').slice(0, 80);
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const products = await Product.find(q ? { name: { $regex: escaped, $options: 'i' } } : {}).sort({ createdAt: -1 });
  res.render('admin/index', { products, q });
});

router.get('/products/new', requireAdmin, (req, res) => res.render('admin/form', { product: null, error: null }));
router.post('/products', requireAdmin, uploadImage, async (req, res) => {
  const data = formProduct(req.body);
  if (!data) {
    removeUpload(req);
    return res.status(400).render('admin/form', { product: req.body, error: 'กรุณากรอกชื่อ หมวดหมู่ ราคา และสต็อกให้ถูกต้อง' });
  }
  if (req.file) data.imageUrl = '/uploads/' + req.file.filename;
  await Product.create(data);
  res.redirect('/admin');
});

router.get('/products/:id/edit', requireAdmin, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.sendStatus(404);
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).send('ไม่พบสินค้า');
  res.render('admin/form', { product, error: null });
});
router.post('/products/:id/edit', requireAdmin, uploadImage, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) { removeUpload(req); return res.sendStatus(404); }
  const data = formProduct(req.body);
  if (!data) {
    removeUpload(req);
    return res.status(400).render('admin/form', { product: { ...req.body, _id: req.params.id }, error: 'ข้อมูลสินค้าไม่ถูกต้อง' });
  }
  if (req.file) data.imageUrl = '/uploads/' + req.file.filename;
  await Product.findByIdAndUpdate(req.params.id, data, { runValidators: true });
  res.redirect('/admin');
});
router.post('/products/:id/delete', requireAdmin, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.sendStatus(404);
  await Product.findByIdAndDelete(req.params.id);
  res.redirect('/admin');
});

router.get('/orders', requireAdmin, async (req, res) => {
  res.render('admin/orders', { orders: await Order.find().sort({ createdAt: -1 }) });
});

module.exports = router;
