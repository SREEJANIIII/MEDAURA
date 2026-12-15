import jwt from 'jsonwebtoken'
import { User } from '../models/User.js'

export async function optionalAuth(req, _res, next) {
  const token = req.cookies?.medaura_session
  if (!token) {
    next()
    return
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET, {
      issuer: 'medaura-api',
      audience: 'medaura-client',
    })
    const user = await User.findById(payload.sub)
    if (user?.isActive) req.user = user
    next()
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
      next()
      return
    }
    next(error)
  }
}

export async function requireAuth(req, res, next) {
  const token = req.cookies?.medaura_session
  if (!token) {
    res.status(401).json({
      success: false,
      error: { code: 'AUTH_REQUIRED', message: 'Please sign in to continue.' },
    })
    return
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET, {
      issuer: 'medaura-api',
      audience: 'medaura-client',
    })
    const user = await User.findById(payload.sub)
    if (!user || !user.isActive) {
      res.status(401).json({
        success: false,
        error: { code: 'SESSION_INVALID', message: 'Your session is no longer valid. Please sign in again.' },
      })
      return
    }

    req.user = user
    next()
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
      res.status(401).json({
        success: false,
        error: { code: 'SESSION_INVALID', message: 'Your session has expired. Please sign in again.' },
      })
      return
    }
    next(error)
  }
}
