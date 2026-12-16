import mongoose from 'mongoose'
import { Seller } from './Seller.js'

const inventorySchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  seller: { type: mongoose.Schema.Types.ObjectId, ref: 'Seller', required: true, index: true },
  sellingPrice: { type: Number, required: true, min: [0.01, 'Selling price must be greater than zero.'] },
  stockQuantity: { type: Number, required: true, min: 0, validate: { validator: Number.isInteger, message: 'Stock quantity must be a non-negative integer.' } },
  availability: { type: String, enum: ['AVAILABLE', 'UNAVAILABLE'], default: 'AVAILABLE', index: true },
  fulfilmentOptions: { type: [{ type: String, enum: ['pickup', 'delivery'] }], default: [] },
  // Idempotency ledger for non-transactional order stock restoration.
  stockRestoredOrders: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Order' }], default: [], select: false },
}, { timestamps: true })

inventorySchema.index({ product: 1, seller: 1 }, { unique: true })
inventorySchema.index({ seller: 1, availability: 1 })

inventorySchema.pre('validate', async function ensureApprovedSeller() {
  const seller = await Seller.findById(this.seller).select('verificationStatus')
  if (!seller || seller.verificationStatus !== 'APPROVED') {
    this.invalidate('seller', 'Only approved sellers may manage inventory.')
  }
})

inventorySchema.pre('findOneAndUpdate', async function ensureApprovedSellerOnUpdate() {
  const current = await this.model.findOne(this.getQuery()).select('seller')
  const sellerId = this.getUpdate()?.$set?.seller || current?.seller
  if (!sellerId) return
  const seller = sellerId ? await Seller.findById(sellerId).select('verificationStatus') : null
  if (!seller || seller.verificationStatus !== 'APPROVED') {
    const validationError = new mongoose.Error.ValidationError()
    validationError.addError('seller', new mongoose.Error.ValidatorError({ path: 'seller', message: 'Only approved sellers may manage inventory.' }))
    throw validationError
  }
})

export const Inventory = mongoose.model('Inventory', inventorySchema)
