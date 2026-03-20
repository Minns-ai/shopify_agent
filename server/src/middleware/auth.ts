import type { Request, Response, NextFunction } from 'express';
import { config } from '../config.js';

/**
 * API key authentication middleware.
 * Checks `x-api-key` header or `Authorization: Bearer <token>`.
 * Skips authentication if no SHOPIFY_API_KEY is configured (dev mode).
 */
export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  // Skip auth if no key is configured (development mode)
  if (!config.shopifyApiKey) {
    next();
    return;
  }

  // Skip auth for health endpoint
  if (req.path === '/api/health') {
    next();
    return;
  }

  const apiKey =
    req.headers['x-api-key'] as string ||
    extractBearerToken(req.headers.authorization);

  if (!apiKey || apiKey !== config.shopifyApiKey) {
    res.status(401).json({ error: 'Unauthorized — provide a valid API key via x-api-key header or Authorization: Bearer <token>' });
    return;
  }

  next();
}

function extractBearerToken(header?: string): string | null {
  if (!header?.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}
