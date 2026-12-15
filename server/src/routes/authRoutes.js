import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { currentUser, login, logout, register, updateProfile } from '../controllers/authController.js'
import { optionalAuth, requireAuth } from '../middleware/authMiddleware.js'
import { validateRequest } from '../middleware/validateRequest.js'
import { loginSchema, profileUpdateSchema, registerSchema } from '../validators/authValidator.js'

const router = Router()
const authRateLimit = rateLimit({
  windowMs: Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
  limit: Number(process.env.AUTH_RATE_LIMIT_MAX || (process.env.NODE_ENV === 'test' ? 100 : 10)),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { code: 'RATE_LIMITED', message: 'Too many authentication attempts. Please try again later.' },
  },
})

router.post('/register', authRateLimit, validateRequest(registerSchema), register)
router.post('/login', authRateLimit, validateRequest(loginSchema), login)
router.post('/logout', authRateLimit, logout)
router.get('/me', optionalAuth, currentUser)
router.patch('/me', requireAuth, validateRequest(profileUpdateSchema), updateProfile)

export default router
