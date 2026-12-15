import mongoose from 'mongoose'
import { ZodError } from 'zod'

export function notFoundHandler(req, _res, next) {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`)
  error.status = 404
  error.code = 'NOT_FOUND'
  next(error)
}

export function errorHandler(error, _req, res, _next) {
  if (error instanceof ZodError) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Please check the submitted information.',
        details: error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      },
    })
    return
  }

  if (error?.code === 11000) {
    const duplicateCode = error.keyPattern?.product && error.keyPattern?.seller
      ? 'DUPLICATE_INVENTORY'
      : error.keyPattern?.email ? 'EMAIL_EXISTS' : 'DUPLICATE_RESOURCE'
    res.status(409).json({
      success: false,
      error: { code: duplicateCode, message: duplicateCode === 'EMAIL_EXISTS' ? 'An account with this email already exists.' : 'This resource already exists.' },
    })
    return
  }

  if (error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'The submitted information is invalid.',
        details: error instanceof mongoose.Error.ValidationError
          ? Object.values(error.errors).map((item) => ({ field: item.path, message: item.message }))
          : [{ field: error.path, message: 'Invalid identifier.' }],
      },
    })
    return
  }

  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 600
    ? error.status
    : 500
  const code = error.code || (status === 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR')
  if (status === 500) console.error(error)

  res.status(status).json({
    success: false,
    error: {
      code,
      message: status === 500 ? 'An unexpected server error occurred.' : error.message,
    },
  })
}
