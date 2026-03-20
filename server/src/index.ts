import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config.js';
import { authMiddleware } from './middleware/auth.js';
import { productRateLimit, chatRateLimit } from './middleware/rateLimit.js';
import productsRouter from './routes/products.js';
import chatRouter from './routes/chat.js';
import healthRouter from './routes/health.js';

const app = express();

// ── Security ────────────────────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: false, // Allow inline styles for Tailwind
  crossOriginEmbedderPolicy: false,
}));
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// ── Auth ────────────────────────────────────────────────────────────
app.use(authMiddleware);

// ── Rate limiting ───────────────────────────────────────────────────
app.use('/api/products', productRateLimit);
app.use('/api/chat', chatRateLimit);

// ── Routes ──────────────────────────────────────────────────────────
app.use('/api', productsRouter);
app.use('/api', chatRouter);
app.use('/api', healthRouter);

// ── Global error handler ────────────────────────────────────────────
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[error]', err.message);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(config.port, () => {
  console.log(`\n  ╔══════════════════════════════════════════╗`);
  console.log(`  ║       Shopify Agent (minns-powered)      ║`);
  console.log(`  ╠══════════════════════════════════════════╣`);
  console.log(`  ║  Server:    http://localhost:${config.port}        ║`);
  console.log(`  ║  MINNS:     ${config.minnsApiKey ? '✓ configured' : '✗ missing'}            ║`);
  console.log(`  ║  LLM:       ${config.openaiApiKey || config.anthropicApiKey ? '✓ configured' : '✗ missing'}            ║`);
  console.log(`  ║  Auth:      ${config.shopifyApiKey ? '✓ enabled' : '○ open (dev)'}            ║`);
  console.log(`  ║  Shopify:   ${config.shopifyStoreUrl ? '✓ API' : '○ static catalog'}         ║`);
  console.log(`  ╚══════════════════════════════════════════╝\n`);
});
