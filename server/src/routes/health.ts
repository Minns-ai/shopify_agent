import { Router } from 'express';
import { createClient } from 'minns-sdk';
import { config } from '../config.js';

const router = Router();

router.get('/health', async (_req, res) => {
  let minnsHealthy = false;
  try {
    const client = createClient(config.minnsApiKey);
    const health = await client.healthCheck();
    minnsHealthy = health.is_healthy;
    await client.destroy();
  } catch {
    // minns not reachable
  }

  res.json({
    status: 'ok',
    minns: minnsHealthy,
    llm: !!(config.openaiApiKey || config.anthropicApiKey),
    is_healthy: minnsHealthy && !!(config.openaiApiKey || config.anthropicApiKey),
  });
});

export default router;
