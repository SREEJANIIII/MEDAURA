const writeMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export function requestSecurityMiddleware(allowedOrigins) {
  const originSet = new Set(allowedOrigins)
  return (req, res, next) => {
    if (!writeMethods.has(req.method)) {
      next()
      return
    }

    const origin = req.get('origin')
    if (origin && !originSet.has(origin)) {
      res.status(403).json({
        success: false,
        error: { code: 'ORIGIN_NOT_ALLOWED', message: 'This request origin is not allowed.' },
      })
      return
    }

    if (req.get('x-medaura-request') !== '1') {
      res.status(403).json({
        success: false,
        error: { code: 'REQUEST_HEADER_REQUIRED', message: 'This request could not be verified.' },
      })
      return
    }

    next()
  }
}
