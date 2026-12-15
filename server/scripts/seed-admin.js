import 'dotenv/config'
import { z } from 'zod'
import { connectDB, disconnectDB } from '../src/config/db.js'
import { User } from '../src/models/User.js'
import { emailSchema, passwordSchema, phoneSchema } from '../src/validators/authValidator.js'

const adminSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: emailSchema,
  password: passwordSchema.min(12, 'Admin password must be at least 12 characters.'),
  phone: phoneSchema,
})

async function seedAdmin() {
  const { name, email, password, phone } = adminSchema.parse({
    name: process.env.ADMIN_NAME,
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
    phone: process.env.ADMIN_PHONE,
  })

  await connectDB()
  const existing = await User.findOne({ email })
  if (existing) {
    if (existing.role !== 'admin') {
      throw new Error('ADMIN_EMAIL already belongs to a non-admin account; no role was changed.')
    }
    console.info('The configured admin account already exists; no changes made.')
    return
  }

  await User.create({ name, email, password, phone, role: 'admin' })
  console.info('Admin account created. No credentials were printed.')
}

seedAdmin()
  .catch((error) => {
    console.error(`Admin seed failed: ${error.message}`)
    process.exitCode = 1
  })
  .finally(disconnectDB)
