import mongoose from 'mongoose'

const productImageSchema = new mongoose.Schema({
  url: { type: String, required: true, trim: true, maxlength: 2048 },
  alt: { type: String, trim: true, maxlength: 160, default: '' },
}, { _id: false })

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 180 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 180 },
  sku: { type: String, unique: true, sparse: true, uppercase: true, trim: true, maxlength: 80 },
  description: { type: String, trim: true, maxlength: 5000, default: '' },
  category: { type: String, required: true, enum: ['MEDICINES', 'MEDICAL_EQUIPMENT'], index: true },
  subcategory: { type: String, trim: true, maxlength: 100, default: '' },
  brand: { type: String, trim: true, maxlength: 120, default: '' },
  manufacturer: { type: String, trim: true, maxlength: 160, default: '' },
  images: { type: [productImageSchema], default: [] },
  specifications: { type: Map, of: String, default: () => ({}) },
  prescriptionRequired: { type: Boolean, default: false },
  active: { type: Boolean, default: true, index: true },
}, { timestamps: true })

productSchema.index({ name: 'text', brand: 'text', subcategory: 'text' })
productSchema.index({ category: 1, active: 1 })

export const Product = mongoose.model('Product', productSchema)
