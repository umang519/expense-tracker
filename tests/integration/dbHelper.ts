import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose from "mongoose";

let mongod: MongoMemoryReplSet | null = null;

// lib/db.ts reads MONGODB_URI at module-load time, so callers must set this
// (via startTestDb, before dynamically importing anything under lib/) rather
// than connecting to a real Atlas cluster.
// A single-node replica set (not a standalone server) because admin actions
// use transactions, which MongoDB only supports on replica sets — same as Atlas.
export async function startTestDb(): Promise<void> {
  mongod = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  process.env.MONGODB_URI = mongod.getUri();
}

export async function stopTestDb(): Promise<void> {
  await mongoose.disconnect();
  await mongod?.stop();
  mongod = null;
}

// Protected API routes require the JWT's user to exist and not be disabled
// (lib/session.ts), so suites that sign tokens for a generated id must create
// the matching account. Imported lazily for the same MONGODB_URI reason above.
export async function createTestUser(userId: string, email = `${userId}@test.dev`): Promise<void> {
  const User = (await import("@/models/User")).default;
  await User.create({ _id: userId, email, passwordHash: "x", isEmailVerified: true });
}

export async function clearTestDb(): Promise<void> {
  const { connections } = mongoose;
  for (const conn of connections) {
    if (!conn.db) continue;
    const collections = await conn.db.collections();
    for (const collection of collections) {
      await collection.deleteMany({});
    }
  }
}
