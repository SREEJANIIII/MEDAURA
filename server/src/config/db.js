import mongoose from 'mongoose'

export async function connectDB(uri = process.env.MONGO_URI) {
  if (!uri) {
    throw new Error('MONGO_URI is required to start the Medaura API.')
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
  })

  console.info(`MongoDB connected (${mongoose.connection.name}).`)
  return mongoose.connection
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect()
  }
}
