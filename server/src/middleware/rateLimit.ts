import type { Request, Response, NextFunction } from 'express';

interface WindowEntry {
  count: number;
  windowStart: number;
}

/**
 * In-memory sliding window rate limiter.
 * Returns Express middleware.
 */
export function rateLimit(opts: { windowMs: number; max: number; message?: string }) {
  const { windowMs, max, message } = opts;
  const store = new Map<string, WindowEntry>();

  // Cleanup stale entries every 60s
  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of store) {
      if (now - entry.windowStart > windowMs * 2) {
        store.delete(key);
      }
    }
  }, 60_000).unref();

  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const entry = store.get(key);

    if (!entry || now - entry.windowStart > windowMs) {
      // New window
      store.set(key, { count: 1, windowStart: now });
      next();
      return;
    }

    entry.count++;
    if (entry.count > max) {
      const retryAfter = Math.ceil((entry.windowStart + windowMs - now) / 1000);
      res.set('Retry-After', String(retryAfter));
      res.status(429).json({
        error: message || 'Too many requests',
        retry_after_seconds: retryAfter,
      });
      return;
    }

    next();
  };
}

/** Product endpoints: 100 req/min */
export const productRateLimit = rateLimit({
  windowMs: 60_000,
  max: 100,
  message: 'Too many product requests — please slow down',
});

/** Chat endpoint: 20 req/min (hits LLM APIs) */
export const chatRateLimit = rateLimit({
  windowMs: 60_000,
  max: 20,
  message: 'Too many chat requests — please wait a moment',
});
