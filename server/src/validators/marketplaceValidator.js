import mongoose from 'mongoose'
import { z } from 'zod'

const objectId = z.string().trim().refine((value) => mongoose.Types.ObjectId.isValid(value), 'Invalid identifier.')
export const productQuerySchema = z.object({ search: z.string().trim().max(100).optional().default(''), category: z.enum(['MEDICINES', 'MEDICAL_EQUIPMENT']).optional(), page: z.coerce.number().int().min(1).max(10000).optional().default(1), limit: z.coerce.number().int().min(1).max(50).optional().default(20) }).strict()
export const productIdSchema = z.object({ productId: objectId }).strict()
export const inventoryIdSchema = z.object({ inventoryId: objectId }).strict()
const fulfilmentOptions = z.array(z.enum(['pickup', 'delivery'])).max(2).refine((items) => new Set(items).size === items.length, 'Fulfilment options must be unique.')
export const createInventorySchema = z.object({ productId: objectId, sellingPrice: z.number().finite().positive('Price must be greater than zero.'), stockQuantity: z.number().int().min(0, 'Stock must be a non-negative integer.'), availability: z.enum(['AVAILABLE', 'UNAVAILABLE']).optional().default('AVAILABLE'), fulfilmentOptions: fulfilmentOptions.default([]) }).strict()
export const updateInventorySchema = z.object({ sellingPrice: z.number().finite().positive('Price must be greater than zero.').optional(), stockQuantity: z.number().int().min(0, 'Stock must be a non-negative integer.').optional(), availability: z.enum(['AVAILABLE', 'UNAVAILABLE']).optional(), fulfilmentOptions: fulfilmentOptions.optional() }).strict().refine((body) => Object.keys(body).length > 0, 'At least one inventory field is required.')

const address = z.object({
  name: z.string().trim().max(100).optional().default(''),
  phone: z.string().trim().max(20).optional().default(''),
  line: z.string().trim().max(240).optional().default(''),
  city: z.string().trim().max(80).optional().default(''),
  pin: z.string().trim().max(12).optional().default(''),
}).strict()

export const createOrderSchema = z.object({
  items: z.array(z.object({ inventoryId: objectId, quantity: z.number().int().positive('Quantity must be a positive integer.') }).strict()).min(1).max(100).refine((items) => new Set(items.map((item) => item.inventoryId)).size === items.length, 'Each inventory listing may appear only once.'),
  fulfilmentType: z.enum(['DELIVERY', 'PICKUP']),
  contactPhone: z.string().trim().max(20).optional().default(''),
  deliveryAddress: address.optional(),
  paymentMethod: z.enum(['UPI', 'CARD', 'PAY_AT_PICKUP']),
}).strict()

export const orderIdSchema = z.object({ orderId: objectId }).strict()
export const orderStatusSchema = z.object({ status: z.enum(['ACCEPTED', 'REJECTED', 'PROCESSING', 'READY_FOR_PICKUP', 'DISPATCHED', 'DELIVERED', 'CANCELLED']) }).strict()
export const orderQuerySchema = z.object({ page: z.coerce.number().int().min(1).max(10000).optional().default(1), limit: z.coerce.number().int().min(1).max(50).optional().default(20) }).strict()
