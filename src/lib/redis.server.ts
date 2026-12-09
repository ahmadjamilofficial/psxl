// ─── Redis-backed ephemeral limits and cache primitives ──────────────────────
// Redis is intentionally kept small (the production database is capped at 30 MB).
// Never store auth sessions, cookies, uploaded files, or financial records here.
// This tiny RESP2 client avoids a runtime dependency and uses Node TCP sockets.
// Server-only: REDIS_PASSWORD is read at runtime and is never logged or returned.

import { serverEnv } from "@/lib/env.server";

const REDIS_HOST = "redis-10378.crce263.ap-south-1-1.ec2.cloud.redislabs.com";
const REDIS_PORT = 10378;
const AUTH_LIMIT_SCRIPT = [
  "local out = {}",
  "for i = 1, #KEYS do",
  "  local count = redis.call('INCR', KEYS[i])",
  "  if count == 1 then redis.call('EXPIRE', KEYS[i], ARGV[1]) end",
  "  table.insert(out, count)",
  "  table.insert(out, redis.call('TTL', KEYS[i]))",
  "end",
  "return out",
].join("\n");

type ParsedResp = { value: unknown; offset: number };

function parseResp(buffer: Buffer, offset = 0): ParsedResp | null {
  if (offset >= buffer.length) return null;
  const marker = buffer[offset];
  const lineEnd = buffer.indexOf("\r\n", offset);
  if (lineEnd < 0) return null;
  const line = buffer.toString("utf8", offset + 1, lineEnd);
  const next = lineEnd + 2;

  if (marker === 43) return { value: line, offset: next }; // +
  if (marker === 45) throw new Error("Redis returned an error response."); // -
  if (marker === 58) return { value: Number(line), offset: next }; // :
  if (marker === 36) {
    const length = Number(line);
    if (length === -1) return { value: null, offset: next };
    if (!Number.isFinite(length) || length < 0) throw new Error("Invalid Redis bulk response.");
    const end = next + length;
    if (buffer.length < end + 2) return null;
    return { value: buffer.toString("utf8", next, end), offset: end + 2 };
  }
  if (marker === 42) {
    const count = Number(line);
    if (count === -1) return { value: null, offset: next };
    if (!Number.isFinite(count) || count < 0 || count > 64) throw new Error("Invalid Redis array response.");
    const values: unknown[] = [];
    let cursor = next;
    for (let i = 0; i < count; i++) {
      const item = parseResp(buffer, cursor);
      if (!item) return null;
      values.push(item.value);
      cursor = item.offset;
    }
    return { value: values, offset: cursor };
  }
  throw new Error("Unsupported Redis response.");
}

function encodeCommand(parts: string[]): Buffer {
  const chunks = parts.map((part) => {
    const value = Buffer.from(part, "utf8");
    return Buffer.concat([Buffer.from(`$${value.length}\r\n`), value, Buffer.from("\r\n")]);
  });
  return Buffer.concat([
    Buffer.from(`*${parts.length}\r\n`),
    ...chunks,
  ]);
}

async function redisCommand(password: string, command: string[]): Promise<unknown> {
  const { createConnection } = await import("node:net");
  return new Promise((resolve, reject) => {
    const socket = createConnection({ host: REDIS_HOST, port: REDIS_PORT });
    let settled = false;
    const finish = (error?: Error, value?: unknown) => {
      if (settled) return;
      settled = true;
      socket.removeAllListeners("data");
      socket.destroy();
      if (error) reject(error);
      else resolve(value);
    };
    const send = async (parts: string[]) => {
      const reply = new Promise<unknown>((replyResolve, replyReject) => {
        let buffer = Buffer.alloc(0);
        const onData = (chunk: Buffer) => {
          buffer = Buffer.concat([buffer, chunk]);
          try {
            const parsed = parseResp(buffer);
            if (!parsed) return;
            socket.off("data", onData);
            replyResolve(parsed.value);
          } catch (error) {
            socket.off("data", onData);
            replyReject(error);
          }
        };
        socket.on("data", onData);
      });
      socket.write(encodeCommand(parts));
      return reply;
    };

    socket.setTimeout(2500);
    socket.once("timeout", () => finish(new Error("Redis connection timed out.")));
    socket.once("error", () => finish(new Error("Redis connection failed.")));
    socket.once("connect", () => {
      void (async () => {
        try {
          await send(["AUTH", "default", password]);
          const value = await send(command);
          finish(undefined, value);
        } catch {
          finish(new Error("Redis command failed."));
        }
      })();
    });
  });
}

/** Read a small public/derived cache entry. Cache failures never break the caller. */
export async function redisGetJson<T>(key: string): Promise<T | null> {
  const password = serverEnv("REDIS_PASSWORD");
  if (!password || !key.startsWith("psxl:cache:v1:")) return null;
  try {
    const value = await redisCommand(password, ["GET", key]);
    if (typeof value !== "string" || value.length > 512 * 1024) return null;
    return JSON.parse(value) as T;
  } catch {
    console.warn("[PSXL Redis] Cache read unavailable.");
    return null;
  }
}

/** Store only bounded, short-lived non-sensitive values; never user records or files. */
export async function redisSetJson(
  key: string,
  value: unknown,
  ttlSeconds: number,
  maxBytes = 512 * 1024,
): Promise<boolean> {
  const password = serverEnv("REDIS_PASSWORD");
  if (!password || !key.startsWith("psxl:cache:v1:")) return false;
  const serialized = JSON.stringify(value);
  if (new TextEncoder().encode(serialized).byteLength > maxBytes) return false;
  const ttl = Math.max(1, Math.min(86_400, Math.floor(ttlSeconds)));
  try {
    await redisCommand(password, ["SET", key, serialized, "EX", String(ttl)]);
    return true;
  } catch {
    console.warn("[PSXL Redis] Cache write unavailable.");
    return false;
  }
}

export interface AuthRateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

const AUTH_POLICIES = {
  signin: { windowSeconds: 15 * 60, ipLimit: 30, identityLimit: 8 },
  signup: { windowSeconds: 60 * 60, ipLimit: 10, identityLimit: 3 },
  otp: { windowSeconds: 60 * 60, ipLimit: 5, identityLimit: 3 },
  recovery: { windowSeconds: 60 * 60, ipLimit: 5, identityLimit: 3 },
  oauth: { windowSeconds: 15 * 60, ipLimit: 30, identityLimit: 8 },
} as const;

async function digest(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function rateLimitAuthAttempt(
  request: Request,
  action: keyof typeof AUTH_POLICIES,
  email?: string,
): Promise<AuthRateLimitResult> {
  const password = serverEnv("REDIS_PASSWORD");
  if (!password) {
    if (typeof process !== "undefined" && process.env?.["NODE_ENV"] !== "production") {
      return { allowed: true, retryAfterSeconds: 0 };
    }
    throw new Error("Redis rate limiting is not configured.");
  }

  const policy = AUTH_POLICIES[action];
  const forwarded = request.headers.get("cf-connecting-ip")
    ?? request.headers.get("x-real-ip")
    ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    ?? "unknown";
  const ipHash = await digest(forwarded);
  const keys = [`psxl:rl:auth:v1:${action}:ip:${ipHash}`];
  if (email?.trim()) {
    const emailHash = await digest(email.trim().toLowerCase());
    keys.push(`psxl:rl:auth:v1:${action}:email:${emailHash}`);
  }

  const result = await redisCommand(password, [
    "EVAL", AUTH_LIMIT_SCRIPT, String(keys.length), ...keys, String(policy.windowSeconds),
  ]);
  if (!Array.isArray(result)) throw new Error("Redis rate-limit response was invalid.");

  let allowed = true;
  let retryAfterSeconds = 1;
  for (let i = 0; i < keys.length; i++) {
    const count = Number(result[i * 2]);
    const ttl = Number(result[i * 2 + 1]);
    const limit = i === 0 ? policy.ipLimit : policy.identityLimit;
    if (!Number.isFinite(count) || count > limit) allowed = false;
    if (Number.isFinite(ttl)) retryAfterSeconds = Math.max(retryAfterSeconds, ttl);
  }
  return { allowed, retryAfterSeconds };
}
