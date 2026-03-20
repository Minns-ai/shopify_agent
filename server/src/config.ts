import dotenv from 'dotenv';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
// Load .env from repo root (two levels up from server/src/)
dotenv.config({ path: resolve(__dirname, '../../.env') });

export const config = {
  port: parseInt(process.env.SHOPIFY_PORT || '3002', 10),
  minnsApiKey: process.env.MINNS_API_KEY || '',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  anthropicApiKey: process.env.ANTHROPIC_API_KEY || '',
  defaultProvider: (process.env.LLM_PROVIDER || 'openai') as 'openai' | 'anthropic',
  agentId: parseInt(process.env.AGENT_ID || '2001', 10),
  sessionId: parseInt(process.env.SESSION_ID || '1', 10),

  // Auth — when set, all endpoints (except /health) require this key
  shopifyApiKey: process.env.SHOPIFY_API_KEY || '',

  // Shopify API — when set, uses real Shopify Admin API instead of static catalog
  shopifyStoreUrl: process.env.SHOPIFY_STORE_URL || '',
  shopifyAccessToken: process.env.SHOPIFY_ACCESS_TOKEN || '',
};
