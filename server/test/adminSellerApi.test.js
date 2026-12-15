import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { MongoMemoryServer } from 'mongodb-memory-server'
import mongoose from 'mongoose'
import request from 'supertest'
import app from '../src/app.js'
import { Product } from '../src/models/Product.js'
import { Seller } from '../src/models/Seller.js'
import { User } from '../src/models/User.js'

process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'test-only-secret-with-at-least-thirty-two-characters'
process.env.CLIENT_URL = 'http://localhost:5173'
const headers = { Origin: process.env.CLIENT_URL, 'X-Medaura-Request': '1' }
let mongo, adminAgent, customerAgent, sellerAgent, rejectedSellerAgent, pendingSeller, rejectedSeller, product

function phone() { return `+919876${String(Math.floor(Math.random() * 1000000)).padStart(6, '0')}` }
async function register(accountType, label) {
  const agent = request.agent(app)
  const result = await agent.post('/api/auth/register').set(headers).send({ name: `${label} User`, email: `${label}-${Date.now()}@example.test`, password: 'StrongPass123', phone: phone(), accountType })
  assert.equal(result.status, 201)
  return { agent, userId: result.body.data.user.id }
}
const applicationFields = (storeName) => ({ storeName, businessType: 'pharmacy', ownerName: 'Demo Owner', businessPhone: '+919876543210', businessEmail: `${storeName.toLowerCase().replaceAll(' ', '.')}@example.test`, address: { line1: '12 Market Road', line2: '', city: 'Bengaluru', state: 'Karnataka', postalCode: '560001' }, location: { latitude: 12.9716, longitude: 77.5946 }, serviceRadius: 8, fulfilmentOptions: ['pickup', 'delivery'], licenceType: 'Demo licence', licenceNumber: `LIC-${storeName.replaceAll(' ', '-')}` })

before(async () => {
  mongo = await MongoMemoryServer.create()
  await mongoose.connect(mongo.getUri())
  await User.create({ name: 'Medaura Admin', email: 'b4-admin@example.test', password: 'StrongAdminPass123', phone: '+919876543299', role: 'admin' })
  adminAgent = request.agent(app)
  const login = await adminAgent.post('/api/auth/login').set(headers).send({ email: 'b4-admin@example.test', password: 'StrongAdminPass123' })
  assert.equal(login.status, 200)
  const customer = await register('customer', 'b4-customer')
  customerAgent = customer.agent
  const seller = await register('seller', 'b4-pending')
  sellerAgent = seller.agent
  await sellerAgent.put('/api/sellers/application').set(headers).send(applicationFields('Pending Pharmacy'))
  pendingSeller = await Seller.findOne({ userId: seller.userId })
  const rejected = await register('seller', 'b4-rejected')
  rejectedSellerAgent = rejected.agent
  await rejectedSellerAgent.put('/api/sellers/application').set(headers).send(applicationFields('Rejected Pharmacy'))
  rejectedSeller = await Seller.findOne({ userId: rejected.userId })
  product = await Product.create({ name: 'B4 Demo Gloves', slug: 'b4-demo-gloves', sku: 'B4-DEMO-GLOVES', category: 'MEDICAL_EQUIPMENT', brand: 'B4 Demo' })
})
after(async () => { await mongoose.disconnect(); await mongo.stop() })

test('admin seller application endpoints enforce authentication and admin role', async () => {
  assert.equal((await request(app).get('/api/admin/seller-applications')).status, 401)
  assert.equal((await customerAgent.get('/api/admin/seller-applications')).status, 403)
  assert.equal((await sellerAgent.get('/api/admin/seller-applications')).status, 403)
})

test('admin can list and view safe application details with filters', async () => {
  const list = await adminAgent.get('/api/admin/seller-applications?status=PENDING&search=Pending%20Pharmacy&page=1&limit=10')
  assert.equal(list.status, 200)
  assert.equal(list.body.data.applications.length, 1)
  assert.equal(list.body.data.applications[0].storeName, 'Pending Pharmacy')
  assert.equal(list.body.data.applications[0].verificationDocument.metadataOnly, true)
  assert.equal('password' in list.body.data.applications[0], false)
  const detail = await adminAgent.get(`/api/admin/seller-applications/${pendingSeller._id}`)
  assert.equal(detail.status, 200)
  assert.equal(detail.body.data.application.businessEmail, 'pending.pharmacy@example.test')
  assert.equal(detail.body.data.application.verificationDocument.available, false)
})

test('admin can approve pending applications and cannot repeat approval', async () => {
  const approved = await adminAgent.patch(`/api/admin/seller-applications/${pendingSeller._id}/approve`).set(headers).send({ adminId: 'should-be-ignored' })
  assert.equal(approved.status, 200)
  assert.equal(approved.body.data.application.verificationStatus, 'APPROVED')
  assert.ok(approved.body.data.application.adminReviewedAt)
  const repeated = await adminAgent.patch(`/api/admin/seller-applications/${pendingSeller._id}/approve`).set(headers).send({})
  assert.equal(repeated.status, 409)
  assert.equal(repeated.body.error.code, 'APPLICATION_ALREADY_APPROVED')
})

test('admin rejection requires a reason, supports resubmission, and approved sellers can manage inventory', async () => {
  const missingReason = await adminAgent.patch(`/api/admin/seller-applications/${rejectedSeller._id}/reject`).set(headers).send({})
  assert.equal(missingReason.status, 400)
  const rejected = await adminAgent.patch(`/api/admin/seller-applications/${rejectedSeller._id}/reject`).set(headers).send({ reason: 'The submitted licence needs updating.' })
  assert.equal(rejected.status, 200)
  assert.equal(rejected.body.data.application.verificationStatus, 'REJECTED')
  assert.equal(rejected.body.data.application.rejectionReason, 'The submitted licence needs updating.')
  const resubmitted = await rejectedSellerAgent.put('/api/sellers/application').set(headers).send(applicationFields('Rejected Pharmacy Resubmitted'))
  assert.equal(resubmitted.status, 200)
  assert.equal(resubmitted.body.data.seller.verificationStatus, 'PENDING')
  const approved = await adminAgent.patch(`/api/admin/seller-applications/${rejectedSeller._id}/approve`).set(headers).send({})
  assert.equal(approved.status, 200)
  const inventory = await sellerAgent.post('/api/sellers/inventory').set(headers).send({ productId: product._id.toString(), sellingPrice: 45, stockQuantity: 3 })
  assert.equal(inventory.status, 201)
})

test('invalid application IDs are handled safely', async () => {
  const result = await adminAgent.get('/api/admin/seller-applications/not-an-object-id')
  assert.equal(result.status, 400)
  assert.equal(result.body.error.code, 'VALIDATION_ERROR')
})
