import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { MongoMemoryServer } from 'mongodb-memory-server'
import mongoose from 'mongoose'
import { Inventory } from '../src/models/Inventory.js'
import { Order } from '../src/models/Order.js'
import { Product } from '../src/models/Product.js'
import { Seller } from '../src/models/Seller.js'
import { User } from '../src/models/User.js'

let mongo
let product
let seller
let customer

before(async () => {
  mongo = await MongoMemoryServer.create()
  await mongoose.connect(mongo.getUri())
  customer = await User.create({ name: 'Demo Customer', email: 'models-customer@example.test', password: 'StrongPass123', phone: '+919876543210', role: 'customer' })
  const sellerUser = await User.create({ name: 'Demo Seller', email: 'models-seller@example.test', password: 'StrongPass123', phone: '+919876543211', role: 'seller' })
  seller = await Seller.create({ userId: sellerUser._id, verificationStatus: 'APPROVED' })
  product = await Product.create({ name: 'Demo Paracetamol', slug: 'demo-paracetamol-650', category: 'MEDICINES', brand: 'DemoCare' })
})

after(async () => {
  await mongoose.disconnect()
  await mongo.stop()
})

test('Product validates canonical catalogue fields and prevents duplicate slugs', async () => {
  await assert.rejects(Product.create({ name: 'No category', slug: 'no-category' }), mongoose.Error.ValidationError)
  await assert.rejects(Product.create({ name: 'Duplicate', slug: product.slug, category: 'MEDICINES' }), /duplicate key/)
})

test('Inventory validates price, integer stock, approved seller and duplicate seller listings', async () => {
  const listing = await Inventory.create({ product: product._id, seller: seller._id, sellingPrice: 32, stockQuantity: 4, fulfilmentOptions: ['pickup'] })
  assert.equal(listing.availability, 'AVAILABLE')
  await assert.rejects(Inventory.create({ product: product._id, seller: seller._id, sellingPrice: 0, stockQuantity: 1 }), mongoose.Error.ValidationError)
  await assert.rejects(Inventory.create({ product: product._id, seller: seller._id, sellingPrice: 30, stockQuantity: 1 }), /duplicate key/)

  const pendingUser = await User.create({ name: 'Pending Seller', email: 'models-pending@example.test', password: 'StrongPass123', phone: '+919876543212', role: 'seller' })
  const pendingSeller = await Seller.create({ userId: pendingUser._id, verificationStatus: 'PENDING' })
  await assert.rejects(Inventory.create({ product: product._id, seller: pendingSeller._id, sellingPrice: 20, stockQuantity: 1 }), mongoose.Error.ValidationError)
})

test('Order validates relationships, snapshots and delivery requirements', async () => {
  const inventory = await Inventory.findOne({ product: product._id, seller: seller._id })
  const order = await Order.create({
    customer: customer._id, seller: seller._id, fulfilmentType: 'DELIVERY',
    deliveryAddress: { name: 'Demo Customer', phone: '+919876543210', line: 'Demo Street', city: 'Bengaluru', pin: '560001' },
    contactPhone: '+919876543210', paymentMethod: 'UPI',
    items: [{ product: product._id, inventory: inventory._id, productNameSnapshot: 'Demo Paracetamol', quantity: 2, unitPriceSnapshot: 32, subtotal: 64 }], totalAmount: 64,
  })
  assert.equal(order.orderStatus, 'PLACED')
  assert.equal(order.paymentStatus, 'PENDING')
  assert.equal(order.items[0].productNameSnapshot, 'Demo Paracetamol')
  await assert.rejects(Order.create({ customer: customer._id, seller: seller._id, fulfilmentType: 'DELIVERY', paymentMethod: 'UPI', items: order.items, totalAmount: 64 }), mongoose.Error.ValidationError)
})
