const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema({
  name: { type: String, required: [true, 'กรุณากรอกชื่อบริการ'], trim: true, maxlength: 100 },
  category: { type: String, required: [true, 'กรุณาเลือกหมวดหมู่'], trim: true, maxlength: 60 },
  description: { type: String, required: [true, 'กรุณากรอกรายละเอียด'], trim: true, maxlength: 1000 },
  price: { type: Number, required: [true, 'กรุณากรอกราคา'], min: 0 },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

module.exports = mongoose.model('Service', serviceSchema);
