import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { MongoMemoryServer } from 'mongodb-memory-server'
import mongoose from 'mongoose'
import request from 'supertest'
import app from '../src/app.js'
import { Product } from '../src/models/Product.js'
import { Seller } from '../src/models/Seller.js'

process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'test-only-secret-with-at-least-thirty-two-characters'
process.env.CLIENT_URL = 'http://localhost:5173'
let mongo, product, secondProduct, inactiveProduct, approvedAgent, otherAgent, pendingAgent, customerAgent
const headers = { Origin: process.env.CLIENT_URL, 'X-Medaura-Request': '1' }

async function register(accountType, suffix) {
  const agent = request.agent(app)
  const response = await agent.post('/api/auth/register').set(headers).send({ name: `${suffix} User`, email: `${suffix}-${Date.now()}@example.test`, password: 'StrongPass123', phone: `+9198765${String(Math.floor(Math.random() * 100000)).padStart(5, '0')}`, accountType })
  assert.equal(response.status, 201)
  return { agent, userId: response.body.data.user.id }
}

before(async () => {
  mongo = await MongoMemoryServer.create()
  await mongoose.connect(mongo.getUri())
  product = await Product.create({ name: 'Integration Gauze', slug: 'integration-gauze', sku: 'INT-GAUZE-001', category: 'MEDICAL_EQUIPMENT', brand: 'TestBrand' })
  secondProduct = await Product.create({ name: 'Integration Gloves', slug: 'integration-gloves', sku: 'INT-GLOVES-001', category: 'MEDICAL_EQUIPMENT', brand: 'TestBrand' })
  inactiveProduct = await Product.create({ name: 'Inactive Demo', slug: 'inactive-demo', sku: 'INT-INACTIVE-001', category: 'MEDICINES', active: false })
  approvedAgent = await register('seller', 'approved')
  otherAgent = await register('seller', 'other')
  pendingAgent = await register('seller', 'pending')
  customerAgent = await register('customer', 'customer')
  await Seller.updateOne({ userId: approvedAgent.userId }, { $set: { verificationStatus: 'APPROVED' } })
  await Seller.updateOne({ userId: otherAgent.userId }, { $set: { verificationStatus: 'APPROVED' } })
})
after(async () => { await mongoose.disconnect(); await mongo.stop() })

test('public catalogue supports search/category and hides inactive/out-of-stock offers', async () => {
  const created = await approvedAgent.agent.post('/api/sellers/inventory').set(headers).send({ productId: product.id, sellingPrice: 25, stockQuantity: 3, fulfilmentOptions: ['delivery'] })
  assert.equal(created.status, 201)
  const inactive = await approvedAgent.agent.post('/api/sellers/inventory').set(headers).send({ productId: inactiveProduct.id, sellingPrice: 10, stockQuantity: 2 })
  assert.equal(inactive.status, 404)
  const listing = await approvedAgent.agent.get('/api/sellers/inventory')
  const outOfStock = await approvedAgent.agent.patch(`/api/sellers/inventory/${listing.body.data.inventory[0].id}`).set(headers).send({ stockQuantity: 0 })
  assert.equal(outOfStock.status, 200, JSON.stringify(outOfStock.body))
  const publicResponse = await request(app).get('/api/products?search=Gauze&category=MEDICAL_EQUIPMENT')
  assert.equal(publicResponse.status, 200)
  assert.equal(publicResponse.body.data.products.length, 1)
  assert.equal(publicResponse.body.data.products[0].offers.length, 0)
})

test('inventory access is protected by role, approval, and ownership', async () => {
  assert.equal((await request(app).get('/api/sellers/inventory')).status, 401)
  assert.equal((await customerAgent.agent.get('/api/sellers/inventory')).status, 403)
  assert.equal((await pendingAgent.agent.get('/api/sellers/inventory')).status, 403)
  const created = await approvedAgent.agent.post('/api/sellers/inventory').set(headers).send({ productId: secondProduct.id, sellingPrice: 30, stockQuantity: 4 })
  assert.equal(created.status, 201)
  const catalogueProduct = await request(app).get(`/api/products/${secondProduct.id}`)
  assert.equal(catalogueProduct.status, 200)
  assert.equal(catalogueProduct.body.data.product.offers[0].id, created.body.data.inventory.id)
  assert.equal(catalogueProduct.body.data.product.offers[0].sellerId, (await Seller.findOne({ userId: approvedAgent.userId })).id)
  assert.ok(catalogueProduct.body.data.product.offers[0].storeName)
  const foreignRead = await otherAgent.agent.get(`/api/sellers/inventory/${created.body.data.inventory.id}`)
  assert.equal(foreignRead.status, 404)
})

test('inventory validation, duplicate prevention, and summary work', async () => {
  const duplicate = await approvedAgent.agent.post('/api/sellers/inventory').set(headers).send({ productId: product.id, sellingPrice: 31, stockQuantity: 1 })
  assert.equal(duplicate.status, 409)
  assert.equal(duplicate.body.error.code, 'DUPLICATE_INVENTORY')
  const invalid = await approvedAgent.agent.post('/api/sellers/inventory').set(headers).send({ productId: inactiveProduct.id, sellingPrice: 0, stockQuantity: -1 })
  assert.equal(invalid.status, 400)
  const summary = await approvedAgent.agent.get('/api/sellers/inventory/dashboard/summary')
  assert.equal(summary.status, 200)
  assert.equal(summary.body.data.summary.totalProductsListed, 2)
  assert.equal(summary.body.data.summary.totalUnitsInStock, 4)
})
