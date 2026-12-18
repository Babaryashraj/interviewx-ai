import mongoose from 'mongoose';

let mongoConnected = false;

export async function connectDatabase(): Promise<boolean> {
  const uri = process.env.MONGODB_URI?.trim();

  if (!uri) {
    console.info('[DB] MONGODB_URI not set — using local persistent JSON store.');
    mongoConnected = false;
    return false;
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 2500,
      connectTimeoutMS: 2500,
    });
    mongoConnected = true;
    console.info('[DB] Connected to MongoDB via Mongoose.');

    mongoose.connection.on('disconnected', () => {
      mongoConnected = false;
      console.warn('[DB] MongoDB disconnected — falling back to local persistent store.');
    });

    mongoose.connection.on('reconnected', () => {
      mongoConnected = true;
      console.info('[DB] MongoDB reconnected.');
    });

    return true;
  } catch (error) {
    mongoConnected = false;
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`[DB] MongoDB unavailable (${message}) — using local persistent JSON store.`);
    return false;
  }
}

export function isMongoConnected(): boolean {
  return mongoConnected && mongoose.connection.readyState === 1;
}
