export function validateRequest(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source])
    if (!result.success) {
      next(result.error)
      return
    }

    req[`validated${source[0].toUpperCase()}${source.slice(1)}`] = result.data
    next()
  }
}
