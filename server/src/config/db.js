import mongoose from 'mongoose';

export async function connectDb(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
}

export function getDbStatus() {
  // Mongoose readyState 1 means "connected".
  return mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
}
