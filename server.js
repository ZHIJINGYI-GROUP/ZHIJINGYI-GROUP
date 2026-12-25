require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const crypto = require('crypto');
const { promisify } = require('util');
const path = require('path');
const session = require('express-session');
const MongoStore = require('connect-mongo').MongoStore;
const Service = require('./models/Service');
const User = require('./models/User');
const Order = require('./models/Order');

const app = express();
const PORT = process.env.PORT || 3000;
const SESSION_COOKIE = 'zhijingyi.sid';
const SESSION_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
const scrypt = promisify(crypto.scrypt);
const scryptOptions = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);
app.use(express.json({ limit: '16kb' }));
app.use(session({
  name: SESSION_COOKIE,
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  store: MongoStore.create({
    mongoUrl: process.env.MONGODB_URI,
    collectionName: 'sessions',
    ttl: SESSION_MAX_AGE / 1000
  }),
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_MAX_AGE
  }
}));

function publicUser(user) {
  return {
    id: user.id,
    fullName: user.fullName || user.username || 'ลูกค้า',
    company: user.company || 'ไม่ระบุบริษัท',
    email: user.email,
    role: user.role === 'admin' ? 'admin' : 'customer'
  };
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  return scrypt(password, salt, 64, scryptOptions)
    .then(key => `scrypt$16384$8$1$${salt.toString('hex')}$${key.toString('hex')}`);
}

async function verifyPassword(password, passwordHash) {
  const [algorithm, n, r, p, saltHex, keyHex] = String(passwordHash || '').split('$');
  if (algorithm !== 'scrypt' || n !== '16384' || r !== '8' || p !== '1' ||
      !/^[a-f0-9]{32}$/i.test(saltHex || '') || !/^[a-f0-9]{128}$/i.test(keyHex || '')) {
    return false;
  }
  const expected = Buffer.from(keyHex, 'hex');
  const actual = await scrypt(password, Buffer.from(saltHex, 'hex'), expected.length, scryptOptions);
  return crypto.timingSafeEqual(actual, expected);
}

function loadSessionUser(req, res, next) {
  if (!req.session.userId) {
    req.user = null;
    return next();
  }
  User.findById(req.session.userId)
    .then(user => {
      if (!user) {
        return req.session.destroy(error => {
          if (error) return next(error);
          req.user = null;
          next();
        });
      }
      req.user = user;
      next();
    })
    .catch(next);
}

function requireLogin(req, res, next) {
  loadSessionUser(req, res, error => {
    if (error) return next(error);
    if (!req.user) return res.status(401).json({ message: 'กรุณาเข้าสู่ระบบ' });
    next();
  });
}

function requireCustomer(req, res, next) {
  requireLogin(req, res, error => {
    if (error) return next(error);
    if (req.user.role === 'admin') return res.status(403).json({ message: 'รายการนี้สำหรับลูกค้าเท่านั้น' });
    next();
  });
}

function requireAdmin(req, res, next) {
  requireLogin(req, res, error => {
    if (error) return next(error);
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'ไม่มีสิทธิ์เข้าถึงส่วนผู้ดูแลระบบ' });
    next();
  });
}

function requireAdminPage(req, res, next) {
  loadSessionUser(req, res, error => {
    if (error) return next(error);
    if (!req.user) return res.redirect('/login.html');
    if (req.user.role !== 'admin') return res.status(403).send('หน้านี้สำหรับผู้ดูแลระบบเท่านั้น');
    next();
  });
}

function requireCustomerPage(req, res, next) {
  loadSessionUser(req, res, error => {
    if (error) return next(error);
    if (!req.user) return res.redirect('/login.html');
    if (req.user.role === 'admin') return res.redirect('/services.html');
    next();
  });
}

function serializeOrder(order) {
  return {
    id: order.id,
    customer: {
      name: order.customerName,
      company: order.company,
      email: order.email
    },
    service: {
      id: order.serviceId,
      name: order.serviceName,
      category: order.category,
      price: order.price
    },
    status: order.status,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt
  };
}

app.get('/api/health', (req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.status(connected ? 200 : 503).json({
    status: connected ? 'ok' : 'error',
    database: connected ? 'connected' : 'disconnected'
  });
});

app.post('/api/auth/login', async (req, res, next) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = req.body.password;
  if (!email || typeof password !== 'string' || password.length > 128) {
    return res.status(400).json({ message: 'กรุณากรอกอีเมลและรหัสผ่าน' });
  }

  try {
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return res.status(401).json({ message: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' });
    }

    req.session.regenerate(error => {
      if (error) return next(error);
      req.session.userId = user.id;
      req.session.save(saveError => {
        if (saveError) return next(saveError);
        res.json({
          message: 'เข้าสู่ระบบสำเร็จ',
          user: publicUser(user),
          redirect: user.role === 'admin' ? '/services.html' : '/account.html'
        });
      });
    });
  } catch (error) {
    next(error);
  }
});

app.post('/api/auth/logout', (req, res, next) => {
  if (!req.session) return res.json({ message: 'ออกจากระบบแล้ว' });
  req.session.destroy(error => {
    if (error) return next(error);
    res.clearCookie(SESSION_COOKIE, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/'
    });
    res.json({ message: 'ออกจากระบบแล้ว' });
  });
});

app.get('/api/auth/me', requireLogin, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

app.post('/api/users/register', async (req, res, next) => {
  const { fullName, company, email, password, serviceId, confirmed } = req.body || {};
  const normalizedName = typeof fullName === 'string' ? fullName.trim() : '';
  const normalizedCompany = typeof company === 'string' ? company.trim() : '';
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  if (!normalizedName || normalizedName.length > 100) {
    return res.status(400).json({ message: 'กรุณากรอกชื่อ-นามสกุล (ไม่เกิน 100 ตัวอักษร)' });
  }
  if (!normalizedCompany || normalizedCompany.length > 120) {
    return res.status(400).json({ message: 'กรุณากรอกชื่อบริษัท (ไม่เกิน 120 ตัวอักษร)' });
  }
  if (!emailPattern.test(normalizedEmail) || normalizedEmail.length > 254) {
    return res.status(400).json({ message: 'กรุณากรอกอีเมลให้ถูกต้อง' });
  }
  if (typeof password !== 'string' || password.length < 10 || password.length > 128) {
    return res.status(400).json({ message: 'รหัสผ่านต้องมีความยาว 10–128 ตัวอักษร' });
  }
  if (confirmed !== true) {
    return res.status(400).json({ message: 'กรุณายืนยันว่าข้อมูลที่กรอกถูกต้อง' });
  }
  if (!mongoose.isValidObjectId(serviceId)) {
    return res.status(400).json({ message: 'กรุณาเลือกรายการบริการที่ถูกต้อง' });
  }
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ message: 'ฐานข้อมูลยังไม่พร้อม กรุณาลองใหม่ภายหลัง' });
  }

  let createdUser;
  try {
    const service = await Service.findById(serviceId);
    if (!service) return res.status(404).json({ message: 'ไม่พบรายการบริการที่เลือก กรุณาโหลดรายการใหม่' });

    const user = await User.create({
      fullName: normalizedName,
      company: normalizedCompany,
      email: normalizedEmail,
      passwordHash: await hashPassword(password),
      role: 'customer',
      plan: { serviceId: service.id, name: service.name, price: service.price }
    });
    createdUser = user;

    const order = await Order.create({
      user: user.id,
      customerName: user.fullName,
      company: user.company,
      email: user.email,
      serviceId: service.id,
      serviceName: service.name,
      category: service.category,
      price: service.price,
      status: 'pending'
    });

    res.status(201).json({
      message: 'สร้างบัญชีและบันทึกรายการสั่งซื้อเรียบร้อยแล้ว',
      user: publicUser(user),
      order: serializeOrder(order)
    });
  } catch (error) {
    if (createdUser) {
      try {
        await User.deleteOne({ _id: createdUser.id });
      } catch (cleanupError) {
        console.error('ไม่สามารถย้อนการสร้างบัญชีหลังบันทึกคำสั่งซื้อไม่สำเร็จ:', cleanupError.message);
      }
    }
    if (error.code === 11000 && error.keyPattern && error.keyPattern.email) {
      return res.status(409).json({ message: 'อีเมลนี้มีบัญชีอยู่แล้ว' });
    }
    next(error);
  }
});

app.get('/api/orders', requireLogin, async (req, res, next) => {
  try {
    const filter = req.user.role === 'admin' ? {} : { user: req.user.id };
    const orders = await Order.find(filter).sort({ createdAt: -1 });
    res.json(orders.map(serializeOrder));
  } catch (error) {
    next(error);
  }
});

app.post('/api/orders', requireCustomer, async (req, res, next) => {
  const { serviceId } = req.body || {};
  if (!mongoose.isValidObjectId(serviceId)) {
    return res.status(400).json({ message: 'กรุณาเลือกรายการบริการที่ถูกต้อง' });
  }

  try {
    const service = await Service.findById(serviceId);
    if (!service) return res.status(404).json({ message: 'ไม่พบรายการบริการที่เลือก' });
    const order = await Order.create({
      user: req.user.id,
      customerName: req.user.fullName || req.user.username || 'ลูกค้า',
      company: req.user.company || 'ไม่ระบุบริษัท',
      email: req.user.email,
      serviceId: service.id,
      serviceName: service.name,
      category: service.category,
      price: service.price,
      status: 'pending'
    });
    await User.updateOne(
      { _id: req.user.id },
      { $set: { plan: { serviceId: service.id, name: service.name, price: service.price } } }
    );
    res.status(201).json({ message: 'ส่งคำสั่งซื้อให้ Admin ตรวจสอบแล้ว', order: serializeOrder(order) });
  } catch (error) {
    next(error);
  }
});

app.patch('/api/orders/:id/status', requireAdmin, async (req, res, next) => {
  const { status } = req.body || {};
  if (!['pending', 'approved', 'rejected'].includes(status)) {
    return res.status(400).json({ message: 'สถานะคำสั่งซื้อไม่ถูกต้อง' });
  }

  try {
    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    );
    if (!order) return res.status(404).json({ message: 'ไม่พบคำสั่งซื้อ' });
    res.json({ message: 'อัปเดตสถานะคำสั่งซื้อแล้ว', order: serializeOrder(order) });
  } catch (error) {
    next(error);
  }
});

const adminPages = [
  '/admin.html',
  '/services.html',
  '/service-create.html',
  '/service-update.html',
  '/service-delete.html',
  '/service-form.html'
];
app.use(adminPages, requireAdminPage);
app.use('/account.html', requireCustomerPage);

app.get('/api/services', async (req, res, next) => {
  try {
    const filter = typeof req.query.category === 'string' ? { category: req.query.category } : {};
    const services = await Service.find(filter).sort({ createdAt: -1 });
    res.json(services);
  } catch (error) {
    next(error);
  }
});

app.get('/api/services/:id', requireAdmin, async (req, res, next) => {
  try {
    const service = await Service.findById(req.params.id);
    if (!service) return res.status(404).json({ message: 'ไม่พบข้อมูลบริการ' });
    res.json(service);
  } catch (error) {
    next(error);
  }
});

app.post('/api/services', requireAdmin, async (req, res, next) => {
  try {
    const service = await Service.create(req.body);
    res.status(201).json({ message: 'เพิ่มบริการสำเร็จ', service });
  } catch (error) {
    next(error);
  }
});

app.put('/api/services/:id', requireAdmin, async (req, res, next) => {
  try {
    const service = await Service.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!service) return res.status(404).json({ message: 'ไม่พบข้อมูลบริการ' });
    res.json({ message: 'แก้ไขบริการสำเร็จ', service });
  } catch (error) {
    next(error);
  }
});

app.delete('/api/services/:id', requireAdmin, async (req, res, next) => {
  try {
    const service = await Service.findByIdAndDelete(req.params.id);
    if (!service) return res.status(404).json({ message: 'ไม่พบข้อมูลบริการ' });
    res.json({ message: 'ลบบริการสำเร็จ' });
  } catch (error) {
    next(error);
  }
});

app.use(express.static(path.join(__dirname, 'public')));

app.use('/api', (error, req, res, next) => {
  console.error(error);
  if (error.name === 'ValidationError' || error.name === 'CastError') {
    return res.status(400).json({ message: error.message });
  }
  if (error.code === 11000) return res.status(409).json({ message: 'ข้อมูลนี้มีอยู่แล้ว' });
  res.status(500).json({ message: 'เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์' });
});

async function start() {
  if (!process.env.MONGODB_URI) {
    console.error('กรุณากำหนด MONGODB_URI ในไฟล์ .env');
    process.exit(1);
  }
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
    console.error('กรุณากำหนด SESSION_SECRET ที่มีความยาวอย่างน้อย 32 ตัวอักษรในไฟล์ .env');
    process.exit(1);
  }
  app.listen(PORT, () => console.log(`Server running: http://localhost:${PORT}`));
  try {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    console.log('MongoDB connected');
  } catch (error) {
    console.error('MongoDB connection failed:', error.message);
  }
}

start();
