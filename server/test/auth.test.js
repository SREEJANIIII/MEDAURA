import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'

process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'test-only-secret-with-at-least-thirty-two-characters'
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.AUTH_RATE_LIMIT_MAX = '500'

const [{ default: app }, { MongoMemoryServer }, mongooseModule, supertestModule, userModule, sellerModule] = await Promise.all([
  import('../src/app.js'),
  import('mongodb-memory-server'),
  import('mongoose'),
  import('supertest'),
  import('../src/models/User.js'),
  import('../src/models/Seller.js'),
])
const mongoose = mongooseModule.default
const request = supertestModule.default
const { User } = userModule
const { Seller } = sellerModule
const clientOrigin = process.env.CLIENT_URL
let mongo

function registerBody(overrides = {}) {
  return {
    name: 'Taylor Medaura',
    email: `taylor-${Math.random().toString(36).slice(2)}@example.test`,
    password: 'StrongPass123',
    phone: '+919876543210',
    accountType: 'customer',
    ...overrides,
  }
}

function post(path) {
  return request(app)
    .post(path)
    .set('Origin', clientOrigin)
    .set('X-Medaura-Request', '1')
}

before(async () => {
  mongo = await MongoMemoryServer.create()
  await mongoose.connect(mongo.getUri())
})

after(async () => {
  await mongoose.disconnect()
  await mongo.stop()
})

test('configured frontend origin is allowed and unknown origins are rejected', async () => {
  const preflight = await request(app)
    .options('/api/auth/register')
    .set('Origin', clientOrigin)
    .set('Access-Control-Request-Method', 'POST')
    .set('Access-Control-Request-Headers', 'content-type,x-medaura-request')

  assert.equal(preflight.status, 204)
  assert.equal(preflight.headers['access-control-allow-origin'], clientOrigin)
  assert.equal(preflight.headers['access-control-allow-credentials'], 'true')

  const rejected = await post('/api/auth/register')
    .set('Origin', 'https://other.example')
    .send(registerBody())
  assert.equal(rejected.status, 403)
  assert.equal(rejected.body.error.code, 'CORS_ORIGIN_DENIED')
})

test('customer registration, password hashing, login, session restore, role denial and logout', async () => {
  const agent = request.agent(app)
  const account = registerBody()

  const registration = await agent.post('/api/auth/register')
    .set('Origin', clientOrigin)
    .set('X-Medaura-Request', '1')
    .send(account)

  assert.equal(registration.status, 201)
  assert.equal(registration.body.data.user.role, 'customer')
  assert.equal(registration.body.data.user.email, account.email)
  assert.equal('password' in registration.body.data.user, false)
  assert.match(registration.headers['set-cookie'][0], /HttpOnly/i)
  assert.match(registration.headers['set-cookie'][0], /Path=\/api/i)
  assert.equal((await agent.get('/api/auth/me')).body.data.user.id, registration.body.data.user.id)
  assert.equal((await agent.get('/api/customer/me')).status, 200)
  assert.equal((await agent.get('/api/admin/me')).status, 403)
  const updatedProfile = await agent.patch('/api/auth/me')
    .set('Origin', clientOrigin)
    .set('X-Medaura-Request', '1')
    .send({ name: 'Taylor Updated', phone: '+919876543211' })
  assert.equal(updatedProfile.status, 200)
  assert.equal(updatedProfile.body.data.user.name, 'Taylor Updated')
  assert.equal(updatedProfile.body.data.user.phone, '+919876543211')

  const storedUser = await User.findOne({ email: account.email }).select('+password')
  assert.notEqual(storedUser.password, account.password)
  assert.equal(await storedUser.comparePassword(account.password), true)

  const wrongPassword = await post('/api/auth/login')
    .send({ email: account.email, password: 'WrongPass123' })
  assert.equal(wrongPassword.status, 401)
  assert.equal(wrongPassword.body.error.code, 'INVALID_CREDENTIALS')

  const logout = await agent.post('/api/auth/logout')
    .set('Origin', clientOrigin)
    .set('X-Medaura-Request', '1')
  assert.equal(logout.status, 200)
  assert.equal((await agent.get('/api/auth/me')).body.data.user, null)

  const login = await agent.post('/api/auth/login')
    .set('Origin', clientOrigin)
    .set('X-Medaura-Request', '1')
    .send({ email: account.email.toUpperCase(), password: account.password })
  assert.equal(login.status, 200)
  assert.equal(login.body.data.user.id, registration.body.data.user.id)
  assert.equal((await agent.get('/api/auth/me')).status, 200)
})

test('seller registration creates a pending profile and seller application access is role-limited', async () => {
  const agent = request.agent(app)
  const account = registerBody({ accountType: 'seller' })
  const registration = await agent.post('/api/auth/register')
    .set('Origin', clientOrigin)
    .set('X-Medaura-Request', '1')
    .send(account)

  assert.equal(registration.status, 201)
  assert.equal(registration.body.data.user.role, 'seller')
  const seller = await Seller.findOne({ userId: registration.body.data.user.id })
  assert.ok(seller)
  assert.equal(seller.verificationStatus, 'NOT_SUBMITTED')
  assert.deepEqual(seller.fulfilmentOptions, [])
  assert.equal((await agent.get('/api/sellers/application')).body.data.seller.verificationStatus, 'NOT_SUBMITTED')
  assert.equal((await agent.get('/api/customer/me')).status, 403)

  const submitted = await agent.put('/api/sellers/application')
    .set('Origin', clientOrigin)
    .set('X-Medaura-Request', '1')
    .send({
      storeName: 'Neighbourhood Medicals',
      businessType: 'pharmacy',
      ownerName: 'Taylor Medaura',
      businessPhone: '+919876543210',
      businessEmail: account.email,
      address: {
        line1: '12 Market Road',
        line2: '',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560001',
      },
      location: { latitude: 12.9716, longitude: 77.5946 },
      serviceRadius: 8,
      fulfilmentOptions: ['pickup', 'delivery'],
      licenceType: 'Pharmacy licence',
      licenceNumber: 'PH-12345',
    })
  assert.equal(submitted.status, 200)
  assert.equal(submitted.body.data.seller.verificationStatus, 'PENDING')
  assert.deepEqual(submitted.body.data.seller.location, { longitude: 77.5946, latitude: 12.9716 })

  await Seller.updateOne({ userId: registration.body.data.user.id }, { $set: { verificationStatus: 'REJECTED', rejectionReason: 'Please provide a current licence.' } })
  const rejected = await agent.get('/api/sellers/application')
  assert.equal(rejected.body.data.seller.verificationStatus, 'REJECTED')
  assert.equal(rejected.body.data.seller.rejectionReason, 'Please provide a current licence.')
  const resubmitted = await agent.put('/api/sellers/application')
    .set('Origin', clientOrigin)
    .set('X-Medaura-Request', '1')
    .send({
      storeName: 'Neighbourhood Medicals Updated', ownerName: 'Taylor Medaura', businessType: 'pharmacy',
      businessPhone: '+919876543210', businessEmail: account.email,
      address: { line1: '12 Market Road', line2: '', city: 'Bengaluru', state: 'Karnataka', postalCode: '560001' },
      location: { latitude: 12.9716, longitude: 77.5946 }, serviceRadius: 8,
      fulfilmentOptions: ['pickup'], licenceType: 'Pharmacy licence', licenceNumber: 'PH-67890',
    })
  assert.equal(resubmitted.status, 200)
  assert.equal(resubmitted.body.data.seller.verificationStatus, 'PENDING')

  await Seller.updateOne({ userId: registration.body.data.user.id }, { $set: { verificationStatus: 'APPROVED' } })
  const approvedEdit = await agent.put('/api/sellers/application')
    .set('Origin', clientOrigin).set('X-Medaura-Request', '1').send({
      storeName: 'Should Not Change', ownerName: 'Taylor Medaura', businessType: 'pharmacy',
      businessPhone: '+919876543210', businessEmail: account.email,
      address: { line1: '12 Market Road', line2: '', city: 'Bengaluru', state: 'Karnataka', postalCode: '560001' },
      location: { latitude: 12.9716, longitude: 77.5946 }, serviceRadius: 8,
      fulfilmentOptions: ['pickup'], licenceType: 'Pharmacy licence', licenceNumber: 'PH-99999',
    })
  assert.equal(approvedEdit.status, 409)
  assert.equal(approvedEdit.body.error.code, 'APPLICATION_ALREADY_APPROVED')
})

test('registration validates email and password, rejects duplicate emails and prevents role escalation', async () => {
  const account = registerBody({ email: 'duplicate@example.test' })
  const first = await post('/api/auth/register').send(account)
  assert.equal(first.status, 201)

  const duplicate = await post('/api/auth/register').send(account)
  assert.equal(duplicate.status, 409)
  assert.equal(duplicate.body.error.code, 'EMAIL_EXISTS')

  const badEmail = await post('/api/auth/register').send(registerBody({ email: 'not-an-email' }))
  assert.equal(badEmail.status, 400)
  assert.equal(badEmail.body.error.code, 'VALIDATION_ERROR')

  const weakPassword = await post('/api/auth/register').send(registerBody({ password: 'short' }))
  assert.equal(weakPassword.status, 400)
  const formattedPhone = await post('/api/auth/register').send(registerBody({
    email: 'formatted-phone@example.test',
    phone: '+91 98765 43210',
  }))
  assert.equal(formattedPhone.status, 201)
  assert.equal(formattedPhone.body.data.user.phone, '+919876543210')
  const multibytePassword = await post('/api/auth/register').send(registerBody({
    email: 'long-password@example.test',
    password: `${'é'.repeat(36)}Aa1`,
  }))
  assert.equal(multibytePassword.status, 400)

  const roleEscalation = await post('/api/auth/register').send(registerBody({ role: 'admin' }))
  assert.equal(roleEscalation.status, 400)

  const publicAdmin = await post('/api/auth/register').send(registerBody({ accountType: 'admin' }))
  assert.equal(publicAdmin.status, 400)
  assert.equal(await User.countDocuments({ role: 'admin' }), 0)
})

test('protected routes reject anonymous and unverified seller inventory access is not exposed', async () => {
  const anonymous = await request(app).get('/api/customer/me')
  assert.equal(anonymous.status, 401)

  const seller = await post('/api/auth/register')
    .send(registerBody({ accountType: 'seller' }))
  assert.equal(seller.status, 201)
  const tokenCookie = seller.headers['set-cookie'][0].split(';')[0]
  const forbidden = await request(app)
    .get('/api/admin/me')
    .set('Cookie', tokenCookie)
  assert.equal(forbidden.status, 403)

  const missingRequestHeader = await request(app)
    .post('/api/auth/logout')
    .set('Origin', clientOrigin)
  assert.equal(missingRequestHeader.status, 403)
  assert.equal(missingRequestHeader.body.error.code, 'REQUEST_HEADER_REQUIRED')
})

test('admin seed creates once and refuses to promote an existing customer', async () => {
  const seedScript = fileURLToPath(new URL('../scripts/seed-admin.js', import.meta.url))
  const adminEmail = 'seed-admin@example.test'
  const seedEnv = {
    ...process.env,
    MONGO_URI: mongo.getUri(),
    ADMIN_NAME: 'Medaura Admin',
    ADMIN_EMAIL: adminEmail,
    ADMIN_PASSWORD: 'StrongAdminPass123',
    ADMIN_PHONE: '+919876543212',
  }
  const runSeed = (env) => execFileSync(process.execPath, [seedScript], {
    env,
    encoding: 'utf8',
  })

  assert.match(runSeed(seedEnv), /Admin account created/)
  assert.match(runSeed(seedEnv), /already exists/)
  assert.equal(await User.countDocuments({ email: adminEmail, role: 'admin' }), 1)

  const customerEmail = 'existing-customer@example.test'
  await User.create({
    name: 'Existing Customer',
    email: customerEmail,
    password: 'StrongCustomer123',
    phone: '+919876543213',
    role: 'customer',
  })
  assert.throws(
    () => runSeed({ ...seedEnv, ADMIN_EMAIL: customerEmail }),
    (error) => {
      assert.match(error.stderr.toString(), /non-admin account/)
      return true
    },
  )
  assert.equal(await User.findOne({ email: customerEmail }).then((user) => user.role), 'customer')
})
