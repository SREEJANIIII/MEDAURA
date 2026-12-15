import 'dotenv/config'
import app from './app.js'
import { connectDB, disconnectDB } from './config/db.js'

async function startServer() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be set to at least 32 characters.')
  }

  const sameSite = (process.env.COOKIE_SAME_SITE || 'lax').toLowerCase()
  if (!['lax', 'strict', 'none'].includes(sameSite)) {
    throw new Error('COOKIE_SAME_SITE must be lax, strict, or none.')
  }

  if (sameSite === 'none' && process.env.NODE_ENV !== 'production') {
    throw new Error('COOKIE_SAME_SITE=none requires HTTPS and NODE_ENV=production.')
  }

  await connectDB()
  const port = Number(process.env.PORT || 5000)
  const server = app.listen(port, () => {
    console.info(`Medaura API listening on port ${port}.`)
  })

  const shutdown = async (signal) => {
    console.info(`${signal} received; closing Medaura API.`)
    server.close(async (error) => {
      if (error) {
        console.error(error)
        process.exitCode = 1
      }
      await disconnectDB()
    })
  }

  process.once('SIGINT', () => shutdown('SIGINT'))
  process.once('SIGTERM', () => shutdown('SIGTERM'))
}

startServer().catch((error) => {
  console.error(`Unable to start Medaura API: ${error.message}`)
  process.exitCode = 1
})
