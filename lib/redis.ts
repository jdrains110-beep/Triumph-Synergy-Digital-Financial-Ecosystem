/**
 * Redis singleton client for Triumph Synergy Digital Ecosystem
 *
 * Uses the `redis` v5 (node-redis) package already in package.json.
 * Connects only when the REDIS_URL env var is set. Without it (single-container
 * SoloHost installs) the client never connects, and commands reject immediately
 * so callers take their existing in-memory fallbacks.
 *
 * Pattern: module-level singleton, safe for Next.js
 * hot-reload in development (stored on globalThis).
 */

import { createClient, type RedisClientType } from "redis";

const REDIS_URL = process.env.REDIS_URL;

declare global {
  // Preserve client across hot-reloads in Next.js dev mode
  // eslint-disable-next-line no-var
  var __redisClient: RedisClientType | undefined;
}

function buildClient(): RedisClientType {
  const client = createClient({
    url: REDIS_URL ?? "redis://127.0.0.1:6379",
    disableOfflineQueue: true,
    pingInterval: 30_000, // PING every 30s to defeat server-side idle timeouts
    socket: {
      reconnectStrategy: (retries: number) => Math.min(retries * 500, 5000),
      keepAlive: true, // TCP keep-alive
    },
  }) as RedisClientType;

  if (!REDIS_URL) {
    return client;
  }

  client.on("error", (err: Error) => {
    // node-redis auto-reconnects; only surface non-transient errors to avoid
    // log spam from routine idle-socket recycles.
    const msg = err.message || "";
    const transient =
      msg.includes("Socket closed unexpectedly") ||
      msg.includes("Connection timeout") ||
      msg.includes("ECONNRESET");
    if (!transient) {
      console.error("[redis] connection error:", msg);
    }
  });

  client.connect().catch((err: Error) => {
    console.error("[redis] initial connect failed:", err.message);
  });

  return client;
}

// Singleton — reuse across requests in the same process
if (!globalThis.__redisClient) {
  globalThis.__redisClient = buildClient();
}

export const redis: RedisClientType = globalThis.__redisClient!;

// ─── Convenience helpers ───────────────────────────────────────────────────

/**
 * Get a JSON-serialised value from Redis.
 * Returns null on cache miss or if Redis is unavailable.
 */
export async function cacheGet<T>(key: string): Promise<T | null> {
  try {
    const raw = await redis.get(key);
    if (raw === null) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/**
 * Store a JSON-serialisable value in Redis with an optional TTL (seconds).
 * Silently no-ops if Redis is unavailable.
 */
export async function cacheSet(
  key: string,
  value: unknown,
  ttlSeconds = 300,
): Promise<void> {
  try {
    await redis.set(key, JSON.stringify(value), { EX: ttlSeconds });
  } catch {
    // Silently degrade to in-memory path
  }
}

/**
 * Delete a key from Redis. Silent on error.
 */
export async function cacheDel(key: string): Promise<void> {
  try {
    await redis.del(key);
  } catch {
    // ignore
  }
}
