import { z } from 'zod'

export const emailSchema = z.string()
  .trim()
  .email('Enter a valid email address.')
  .max(254)
  .transform((email) => email.toLowerCase())

export const passwordSchema = z.string()
  .min(8, 'Password must be at least 8 characters.')
  .max(72, 'Password must be no more than 72 characters.')
  .regex(/[a-z]/, 'Password must include a lowercase letter.')
  .regex(/[A-Z]/, 'Password must include an uppercase letter.')
  .regex(/[0-9]/, 'Password must include a number.')
  .refine((password) => Buffer.byteLength(password, 'utf8') <= 72, 'Password must be no more than 72 bytes.')

export const phoneSchema = z.string()
  .trim()
  .transform((phone) => phone.replace(/[\s()-]/g, ''))
  .pipe(z.string().regex(/^\+?[1-9]\d{7,14}$/, 'Enter a valid phone number, including country code if needed.'))

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(100),
  email: emailSchema,
  password: passwordSchema,
  phone: phoneSchema,
  accountType: z.enum(['customer', 'seller'], {
    error: 'Choose a customer or seller account.',
  }),
}).strict()

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required.').max(72),
}).strict()

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(100),
  phone: phoneSchema,
}).strict()

export const sellerApplicationSchema = z.object({
  storeName: z.string().trim().min(2, 'Store name must be at least 2 characters.').max(120),
  businessType: z.enum(['pharmacy', 'medical-equipment', 'combined']),
  ownerName: z.string().trim().min(2, 'Enter the owner name.').max(100),
  businessPhone: phoneSchema,
  businessEmail: emailSchema,
  address: z.object({
    line1: z.string().trim().min(3, 'Enter a street address.').max(160),
    line2: z.string().trim().max(160).optional().default(''),
    city: z.string().trim().min(2, 'Enter a city.').max(80),
    state: z.string().trim().min(2, 'Enter a state.').max(80),
    postalCode: z.string().trim().regex(/^[A-Za-z0-9 -]{4,12}$/, 'Enter a valid postal code.'),
  }).strict(),
  location: z.object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  }).strict(),
  serviceRadius: z.number().min(1).max(100),
  fulfilmentOptions: z.array(z.enum(['pickup', 'delivery'])).min(1, 'Choose at least one fulfilment option.'),
  licenceType: z.string().trim().min(2, 'Enter the licence or registration type.').max(120),
  licenceNumber: z.string().trim().min(2, 'Enter the licence or registration number.').max(120),
  verificationDocument: z.object({
    originalName: z.string().trim().min(1).max(180),
    contentType: z.enum(['application/pdf', 'image/jpeg', 'image/png']),
    size: z.number().int().positive().max(5 * 1024 * 1024, 'The document must be 5 MB or smaller.'),
  }).optional(),
}).strict()
