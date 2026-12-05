import mongoose from 'mongoose';
import { requestDb } from './models/index.js';

/* A Node host keeps one shared connection for the life of the process. */
export async function connect(uri = process.env.MONGODB_URI) {
  if (!uri) throw new Error('MONGODB_URI is not set. Copy .env.example to .env and fill it in.');
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  return mongoose.connection;
}

/* Cloudflare Workers: a connection cannot outlive the request that opened it, so each request gets its own,
   closed once the response has gone. Indexes are not rebuilt on every connection (the import made them). */
export function perRequest(uri) {
  return async (req, res, next) => {
    let conn;
    try {
      const address = uri || process.env.MONGODB_URI;
      if (!address) throw new Error('MONGODB_URI is not set (wrangler secret put MONGODB_URI).');
      conn = await mongoose.createConnection(address, { serverSelectionTimeoutMS: 8000, maxPoolSize: 1, autoIndex: false, autoCreate: false }).asPromise();
    } catch (e) {
      console.error('Kezetuh database connection failed', e?.message);
      return next(Object.assign(new Error('The records could not be reached. Please try again.'), { status: 503 }));
    }
    res.on('close', () => conn.close().catch(() => {}));
    requestDb.run(conn, next);
  };
}

const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
export const dbState = () => states[(requestDb.getStore() || mongoose.connection).readyState] || 'unknown';
