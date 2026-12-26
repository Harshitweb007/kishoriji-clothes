import mongoose from "mongoose";

const cached = globalThis.__mongooseCache || { conn: null, promise: null };
globalThis.__mongooseCache = cached;

export function isMongoConfigured() {
  return Boolean(process.env.MONGODB_URI && process.env.MONGODB_URI.trim());
}

export async function connectDB() {
  const rawUri = process.env.MONGODB_URI;
  const uri = typeof rawUri === "string" ? rawUri.trim() : "";

  if (!uri) {
    const err = new Error(
      "MONGODB_URI is not configured. Add it to your environment variables and redeploy."
    );
    err.code = "MONGO_NOT_CONFIGURED";
    throw err;
  }

  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(uri, {
        bufferCommands: false,
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 8000,
        socketTimeoutMS: 45000,
      })
      .then((mongooseInstance) => mongooseInstance)
      .catch((error) => {
        cached.promise = null;
        throw error;
      });
  }

  try {
    cached.conn = await cached.promise;
    return cached.conn;
  } catch (error) {
    cached.promise = null;
    throw error;
  }
}

export function getDbErrorResponse(error) {
  if (error?.code === "MONGO_NOT_CONFIGURED") {
    return {
      status: 503,
      message:
        "Database is not configured yet. Please add MONGODB_URI to .env.local.",
    };
  }
  if (error?.name === "ValidationError") {
    const firstMsg = Object.values(error.errors || {})[0]?.message;
    return {
      status: 400,
      message: firstMsg || error.message || "Validation failed.",
    };
  }
  if (error?.name === "CastError") {
    return {
      status: 400,
      message: "Invalid identifier format.",
    };
  }
  if (error?.name === "MissingSchemaError") {
    return {
      status: 500,
      message: "Server schema initialization error. Please try again.",
    };
  }
  return {
    status: 503,
    message:
      "Unable to connect to MongoDB. Please verify MONGODB_URI and ensure MongoDB is running.",
  };
}
