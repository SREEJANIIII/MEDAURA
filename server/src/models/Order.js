import mongoose from 'mongoose'

const orderItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  inventory: { type: mongoose.Schema.Types.ObjectId, ref: 'Inventory', required: true },
  productNameSnapshot: { type: String, required: true, trim: true, maxlength: 180 },
  quantity: { type: Number, required: true, min: 1, validate: { validator: Number.isInteger, message: 'Quantity must be a positive integer.' } },
  unitPriceSnapshot: { type: Number, required: true, min: 0.01 },
  subtotal: { type: Number, required: true, min: 0.01 },
}, { _id: false })

const addressSchema = new mongoose.Schema({
  name: { type: String, trim: true, maxlength: 100, default: '' },
  phone: { type: String, trim: true, maxlength: 20, default: '' },
  line: { type: String, trim: true, maxlength: 240, default: '' },
  city: { type: String, trim: true, maxlength: 80, default: '' },
  pin: { type: String, trim: true, maxlength: 12, default: '' },
}, { _id: false })

const orderSchema = new mongoose.Schema({
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  seller: { type: mongoose.Schema.Types.ObjectId, ref: 'Seller', required: true, index: true },
  items: { type: [orderItemSchema], required: true, validate: { validator: (items) => items.length > 0, message: 'An order must contain at least one item.' } },
  fulfilmentType: { type: String, enum: ['DELIVERY', 'PICKUP'], required: true },
  deliveryAddress: { type: addressSchema, default: undefined },
  contactPhone: { type: String, trim: true, maxlength: 20, default: '' },
  paymentMethod: { type: String, enum: ['UPI', 'CARD', 'PAY_AT_PICKUP'], required: true },
  paymentStatus: { type: String, enum: ['PENDING', 'SIMULATED_PAID', 'FAILED', 'REFUNDED'], default: 'PENDING', index: true },
  orderStatus: { type: String, enum: ['PLACED', 'ACCEPTED', 'REJECTED', 'PROCESSING', 'READY_FOR_PICKUP', 'DISPATCHED', 'DELIVERED', 'CANCELLED'], default: 'PLACED', index: true },
  stockRestored: { type: Boolean, default: false, index: true },
  totalAmount: { type: Number, required: true, min: 0.01 },
}, { timestamps: true })

orderSchema.index({ seller: 1, orderStatus: 1, createdAt: -1 })
orderSchema.index({ customer: 1, createdAt: -1 })

orderSchema.pre('validate', function requireDeliveryAddress() {
  if (this.fulfilmentType === 'DELIVERY' && !this.deliveryAddress?.line) {
    this.invalidate('deliveryAddress', 'A delivery address is required for delivery orders.')
  }
})

export const Order = mongoose.model('Order', orderSchema)
