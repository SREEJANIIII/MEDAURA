import mongoose from 'mongoose'
import { z } from 'zod'

const objectId = z.string().trim().refine((value) => mongoose.Types.ObjectId.isValid(value), 'Invalid application identifier.')

export const sellerApplicationQuerySchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED']).optional(),
  search: z.string().trim().max(100).optional().default(''),
  page: z.coerce.number().int().min(1).max(10000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
  sort: z.enum(['asc', 'desc']).optional().default('desc'),
}).strict()

export const sellerApplicationIdSchema = z.object({ applicationId: objectId }).strict()

export const rejectSellerApplicationSchema = z.object({
  reason: z.string().trim().min(3, 'A meaningful rejection reason is required.').max(1000),
}).strict()
