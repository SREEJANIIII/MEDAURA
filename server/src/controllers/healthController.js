import mongoose from 'mongoose'

export function health(_req, res) {
  const database = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
  res.status(database === 'connected' ? 200 : 503).json({
    success: database === 'connected',
    data: { service: 'medaura-api', database },
  })
}
