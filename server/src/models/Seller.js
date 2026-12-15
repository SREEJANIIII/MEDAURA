import mongoose from 'mongoose'

const addressSchema = new mongoose.Schema({
  line1: { type: String, trim: true, maxlength: 160, default: '' },
  line2: { type: String, trim: true, maxlength: 160, default: '' },
  city: { type: String, trim: true, maxlength: 80, default: '' },
  state: { type: String, trim: true, maxlength: 80, default: '' },
  postalCode: { type: String, trim: true, maxlength: 12, default: '' },
}, { _id: false })

const verificationDocumentSchema = new mongoose.Schema({
  originalName: { type: String, trim: true, maxlength: 180, default: '' },
  contentType: { type: String, trim: true, maxlength: 100, default: '' },
  size: { type: Number, min: 0, max: 5 * 1024 * 1024, default: 0 },
  uploadedAt: { type: Date },
}, { _id: false })

const locationSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['Point'],
    default: 'Point',
  },
  coordinates: {
    type: [Number],
    validate: {
      validator(value) {
        return value.length === 2
          && value.every(Number.isFinite)
          && value[0] >= -180 && value[0] <= 180
          && value[1] >= -90 && value[1] <= 90
      },
      message: 'Location coordinates must be [longitude, latitude].',
    },
  },
}, { _id: false })

const sellerSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
    index: true,
  },
  storeName: {
    type: String,
    trim: true,
    maxlength: 120,
    default: '',
  },
  businessType: {
    type: String,
    enum: ['pharmacy', 'medical-equipment', 'combined', null],
    default: null,
  },
  ownerName: { type: String, trim: true, maxlength: 100, default: '' },
  businessPhone: { type: String, trim: true, maxlength: 20, default: '' },
  businessEmail: { type: String, trim: true, lowercase: true, maxlength: 254, default: '' },
  address: {
    type: addressSchema,
    default: () => ({}),
  },
  location: { type: locationSchema, default: undefined },
  serviceRadius: {
    type: Number,
    min: 1,
    max: 100,
    default: 10,
  },
  fulfilmentOptions: {
    type: [{
      type: String,
      enum: ['pickup', 'delivery'],
    }],
    default: [],
  },
  licenceType: { type: String, trim: true, maxlength: 120, default: '' },
  licenceNumber: { type: String, trim: true, maxlength: 120, default: '' },
  verificationDocument: { type: verificationDocumentSchema, default: undefined },
  applicationSubmittedAt: { type: Date, default: null },
  adminReviewedAt: { type: Date, default: null },
  rejectionReason: { type: String, trim: true, maxlength: 1000, default: '' },
  verificationStatus: {
    type: String,
    enum: ['NOT_SUBMITTED', 'PENDING', 'APPROVED', 'REJECTED'],
    default: 'NOT_SUBMITTED',
  },
}, {
  timestamps: true,
  toJSON: {
    transform(_document, returned) {
      delete returned.__v
      return returned
    },
  },
})

sellerSchema.index({ location: '2dsphere' })

export const Seller = mongoose.model('Seller', sellerSchema)
