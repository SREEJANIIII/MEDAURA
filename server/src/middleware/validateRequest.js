export function validateRequest(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body)
    if (!result.success) {
      next(result.error)
      return
    }

    req.validatedBody = result.data
    next()
  }
}
