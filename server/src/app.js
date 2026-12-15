import 'dotenv/config'
import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import adminRoutes from './routes/adminRoutes.js'
import authRoutes from './routes/authRoutes.js'
import customerRoutes from './routes/customerRoutes.js'
import sellerRoutes from './routes/sellerRoutes.js'
import productRoutes from './routes/productRoutes.js'
import inventoryRoutes from './routes/inventoryRoutes.js'
import orderRoutes from './routes/orderRoutes.js'
import { health } from './controllers/healthController.js'
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js'
import { requestSecurityMiddleware } from './middleware/requestSecurityMiddleware.js'

const app = express()
const clientOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

app.set('trust proxy', process.env.NODE_ENV === 'production' ? 1 : false)
app.use(helmet())
app.use(cors({
  origin(origin, callback) {
    if (!origin || clientOrigins.includes(origin)) {
      callback(null, true)
      return
    }
    const error = new Error('Request origin is not allowed by CORS.')
    error.status = 403
    error.code = 'CORS_ORIGIN_DENIED'
    callback(error)
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'X-Medaura-Request'],
}))
app.use(express.json({ limit: '10kb' }))
app.use(cookieParser())
app.use(requestSecurityMiddleware(clientOrigins))
app.use('/api', (_req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})

app.get('/api/health', health)
app.use('/api/auth', authRoutes)
app.use('/api/sellers', sellerRoutes)
app.use('/api/sellers/inventory', inventoryRoutes)
app.use('/api/products', productRoutes)
app.use('/api/orders', orderRoutes)
app.use('/api/customer', customerRoutes)
app.use('/api/admin', adminRoutes)
app.use(notFoundHandler)
app.use(errorHandler)

export default app
