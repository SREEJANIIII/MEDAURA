import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { MongoMemoryServer } from 'mongodb-memory-server'
import mongoose from 'mongoose'
import request from 'supertest'
import app from '../src/app.js'
import { Inventory } from '../src/models/Inventory.js'
import { Product } from '../src/models/Product.js'
import { Seller } from '../src/models/Seller.js'

process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'test-only-secret-with-at-least-thirty-two-characters'
process.env.CLIENT_URL = 'http://localhost:5173'
const headers = { Origin: process.env.CLIENT_URL, 'X-Medaura-Request': '1' }
let mongo, customer, otherCustomer, seller, otherCustomerSeller, sellerAgent, otherSellerAgent, product, inventory, otherInventory

async function register(accountType, label) {
  const agent = request.agent(app)
  const response = await agent.post('/api/auth/register').set(headers).send({ name: `${label} User`, email: `${label}-${Date.now()}-${Math.random()}@example.test`, password: 'StrongPass123', phone: `+919876${String(Math.floor(Math.random() * 1000000)).padStart(6, '0')}`, accountType })
  assert.equal(response.status, 201, JSON.stringify(response.body))
  return { agent, userId: response.body.data.user.id }
}

before(async () => {
  mongo = await MongoMemoryServer.create()
  await mongoose.connect(mongo.getUri())
  customer = await register('customer', 'b7-customer')
  otherCustomer = await register('customer', 'b7-other-customer')
  const sellerAccount = await register('seller', 'b7-seller'); sellerAgent = sellerAccount.agent
  const otherSellerAccount = await register('seller', 'b7-other-seller'); otherSellerAgent = otherSellerAccount.agent
  seller = await Seller.findOneAndUpdate({ userId: sellerAccount.userId }, { verificationStatus: 'APPROVED', storeName: 'B7 Pharmacy' }, { returnDocument: 'after' })
  otherCustomerSeller = await Seller.findOneAndUpdate({ userId: otherSellerAccount.userId }, { verificationStatus: 'APPROVED', storeName: 'Other Pharmacy' }, { returnDocument: 'after' })
  product = await Product.create({ name: 'B7 Gauze', slug: `b7-gauze-${Date.now()}`, sku: `B7-GAUZE-${Date.now()}`, category: 'MEDICAL_EQUIPMENT' })
  const otherProduct = await Product.create({ name: 'B7 Gloves', slug: `b7-gloves-${Date.now()}`, sku: `B7-GLOVES-${Date.now()}`, category: 'MEDICAL_EQUIPMENT' })
  inventory = await Inventory.create({ product: product._id, seller: seller._id, sellingPrice: 25, stockQuantity: 4, fulfilmentOptions: ['pickup', 'delivery'] })
  otherInventory = await Inventory.create({ product: otherProduct._id, seller: otherCustomerSeller._id, sellingPrice: 30, stockQuantity: 4, fulfilmentOptions: ['pickup'] })
})
after(async () => { await mongoose.disconnect(); await mongo.stop() })

const orderBody = (items = [{ inventoryId: inventory?._id.toString(), quantity: 2 }]) => ({ items, fulfilmentType: 'PICKUP', paymentMethod: 'PAY_AT_PICKUP', contactPhone: '+919876543210' })

test('customer creates a seller-scoped order using database price snapshots and decrements stock', async () => {
  const result = await customer.agent.post('/api/orders').set(headers).send(orderBody())
  assert.equal(result.status, 201, JSON.stringify(result.body))
  assert.equal(result.body.data.order.totalAmount, 50)
  assert.equal(result.body.data.order.items[0].unitPriceSnapshot, 25)
  assert.equal(result.body.data.order.paymentStatus, 'PENDING')
  assert.equal((await Inventory.findById(inventory._id)).stockQuantity, 2)
})

test('order creation rejects invalid quantities, unavailable stock, multi-seller carts, and tampered prices', async () => {
  assert.equal((await customer.agent.post('/api/orders').set(headers).send(orderBody([{ inventoryId: inventory._id.toString(), quantity: 0 }]))).status, 400)
  assert.equal((await customer.agent.post('/api/orders').set(headers).send(orderBody([{ inventoryId: inventory._id.toString(), quantity: 99 }]))).status, 409)
  const multi = await customer.agent.post('/api/orders').set(headers).send(orderBody([{ inventoryId: inventory._id.toString(), quantity: 1 }, { inventoryId: otherInventory._id.toString(), quantity: 1 }]))
  assert.equal(multi.status, 400)
  const tampered = await customer.agent.post('/api/orders').set(headers).send({ ...orderBody([{ inventoryId: inventory._id.toString(), quantity: 1 }]), totalAmount: 0, price: 0 })
  assert.equal(tampered.status, 400)
})

test('customers and sellers are restricted to their own orders', async () => {
  const created = await customer.agent.post('/api/orders').set(headers).send(orderBody([{ inventoryId: inventory._id.toString(), quantity: 1 }]))
  assert.equal(created.status, 201)
  const orderId = created.body.data.order.id
  assert.equal((await otherCustomer.agent.get(`/api/orders/${orderId}`)).status, 404)
  assert.equal((await request(app).get(`/api/orders/${orderId}`)).status, 401)
  assert.equal((await sellerAgent.get(`/api/sellers/orders/${orderId}`)).status, 200)
  assert.equal((await otherSellerAgent.get(`/api/sellers/orders/${orderId}`)).status, 404)
})

test('seller status transitions are validated and rejection restores stock exactly once', async () => {
  const created = await customer.agent.post('/api/orders').set(headers).send(orderBody([{ inventoryId: inventory._id.toString(), quantity: 1 }]))
  const orderId = created.body.data.order.id
  assert.equal((await sellerAgent.patch(`/api/sellers/orders/${orderId}/status`).set(headers).send({ status: 'PROCESSING' })).status, 409)
  assert.equal((await sellerAgent.patch(`/api/sellers/orders/${orderId}/status`).set(headers).send({ status: 'REJECTED' })).status, 200)
  assert.equal((await Inventory.findById(inventory._id)).stockQuantity, 1)
  assert.equal((await sellerAgent.patch(`/api/sellers/orders/${orderId}/status`).set(headers).send({ status: 'REJECTED' })).status, 409)
  assert.equal((await Inventory.findById(inventory._id)).stockQuantity, 1)
})

test('invalid order identifiers and unapproved sellers are rejected safely', async () => {
  assert.equal((await customer.agent.get('/api/orders/not-an-object-id')).status, 400)
  const pending = await register('seller', 'b7-pending')
  assert.equal((await pending.agent.get('/api/sellers/orders')).status, 403)
})
