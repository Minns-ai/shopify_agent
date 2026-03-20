import { Router } from 'express';
import { createClient } from 'minns-sdk';
import { config } from '../config.js';
import { createProductSource, getTotalStock, isInStock } from '../services/shopify.js';
import { getSession, pushToSession, clearSession } from '../services/sessions.js';
import {
  wasmCheckStock, wasmRecommend,
  fetchInventoryRows, fetchProductRows,
} from '../services/wasm.js';

const router = Router();
const productSource = createProductSource();

const client = createClient(config.minnsApiKey, {
  agentId: config.agentId,
  sessionId: config.sessionId,
});

// POST /chat — shopping assistant
router.post('/chat', async (req, res) => {
  try {
    const { message, sessionId = 'default' } = req.body;
    if (!message || typeof message !== 'string') {
      res.status(400).json({ error: 'message required' });
      return;
    }

    // Load persisted session
    await pushToSession(sessionId, { role: 'user', content: message });
    const history = await getSession(sessionId);

    // Step 1: Send message to minns for knowledge extraction
    try {
      await client.sendMessage({
        role: 'user',
        content: message,
        case_id: 'shopify-customer-sessions',
        session_id: sessionId,
      });
    } catch {
      // Non-critical — minns ingestion failure shouldn't block chat
    }

    // Step 2: Query minns for relevant knowledge
    let knowledgeContext = '';
    try {
      const nlqResult = await client.query({
        question: message,
        limit: 5,
        sessionId,
      });
      if (nlqResult.answer) {
        knowledgeContext = `\n\nKnowledge from memory:\n${nlqResult.answer}`;
      }
    } catch {
      // NLQ might not have data yet
    }

    // Step 3: Search claims for product facts
    let claimsContext = '';
    try {
      const claimsResult = await client.searchClaims({
        query_text: message,
        top_k: 5,
        min_similarity: 0.5,
      }) as any;
      const claimsList = Array.isArray(claimsResult) ? claimsResult : (claimsResult?.results ?? []);
      if (claimsList.length > 0) {
        const claimTexts = claimsList
          .filter((c: any) => c.claim_text)
          .map((c: any) => `- ${c.claim_text}`)
          .join('\n');
        if (claimTexts) {
          claimsContext = `\n\nRelevant facts:\n${claimTexts}`;
        }
      }
    } catch {
      // Claims may not exist yet
    }

    // Step 4: Build product context using WASM + temporal tables
    const productContext = await buildProductContext(message);

    // Step 5: Build LLM prompt and call
    const systemPrompt = buildSystemPrompt(productContext, knowledgeContext, claimsContext);

    const llmMessages = [
      { role: 'system' as const, content: systemPrompt },
      ...history.slice(-10).map(h => ({ role: h.role as 'user' | 'assistant', content: h.content })),
    ];

    let reply: string;
    try {
      reply = await callLLM(llmMessages);
    } catch {
      reply = await buildFallbackReply(message);
    }

    // Step 6: Send assistant response to minns + persist session
    try {
      await client.sendMessage({
        role: 'assistant',
        content: reply,
        case_id: 'shopify-customer-sessions',
        session_id: sessionId,
        include_assistant_facts: true,
      });
    } catch {
      // Non-critical
    }

    try {
      await client.event('shopify-agent')
        .context(reply, 'assistant_response')
        .semantic(true)
        .send();
    } catch {
      // Non-critical
    }

    await pushToSession(sessionId, { role: 'assistant', content: reply });

    res.json({ reply, sessionId });
  } catch (err: any) {
    console.error('[chat] Error:', err);
    res.status(500).json({ error: err.message || 'Internal error' });
  }
});

// DELETE /chat/session/:id — clear a session
router.delete('/chat/session/:id', async (req, res) => {
  try {
    await clearSession(req.params.id);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ── Product context builder using WASM ──────────────────────────────

async function buildProductContext(query: string): Promise<string> {
  const results = await productSource.searchProducts(query);
  const allProducts = await productSource.getProducts();

  // Detect if user is asking for recommendations
  const isRecommendation = /recommend|suggest|best|top|popular|gift|what should/i.test(query);

  if (isRecommendation) {
    // Use WASM recommend function with data from temporal tables
    try {
      const [productRows, inventoryRows] = await Promise.all([
        fetchProductRows(),
        fetchInventoryRows(),
      ]);

      // Extract category/tag hints from the query
      const categories = [...new Set(allProducts.map(p => p.category))];
      const matchedCategory = categories.find(c => query.toLowerCase().includes(c.toLowerCase()));
      const tagHints = query.toLowerCase().split(/\s+/).filter(w => w.length > 3);

      const wasmResult = await wasmRecommend({
        products: productRows,
        inventory: inventoryRows,
        category: matchedCategory,
        tags: tagHints.length > 0 ? tagHints : undefined,
        limit: 5,
        exclude_out_of_stock: false,
        boost_low_stock: true,
      });

      return `RECOMMENDATIONS (via WASM module, strategy: ${wasmResult.strategy}, ${wasmResult.total_considered} products evaluated):\n` +
        wasmResult.recommendations.map(r =>
          `- ${r.title} (${r.product_id}): $${(r.price_cents / 100).toFixed(2)} | Score: ${r.score.toFixed(2)} | ${r.in_stock ? `${r.available} available` : 'Out of stock'} | ${r.reason}`
        ).join('\n');
    } catch {
      // WASM unavailable — fall through to catalog search
    }
  }

  // Detect if user is asking about stock
  const isStockQuery = /stock|available|inventory|in stock|out of stock|how many|left/i.test(query);

  if (isStockQuery && results.length > 0) {
    // Use WASM check_stock for precise per-variant data
    try {
      const inventoryRows = await fetchInventoryRows(results[0].id);
      if (inventoryRows.length > 0) {
        const stockResult = await wasmCheckStock(results[0].id, inventoryRows);
        const variantLines = stockResult.variants.map(v =>
          `  ${v.title}: ${v.available} available (${v.status})${v.restock_eta ? ` — restocking ${v.restock_eta}` : ''} [${v.warehouse}]`
        ).join('\n');
        return `STOCK CHECK (via WASM module):\n- ${results[0].title} (${results[0].id}): ${stockResult.summary}\n  Variants:\n${variantLines}`;
      }
    } catch {
      // WASM unavailable — fall through
    }
  }

  // Default: catalog search with live stock from temporal tables
  if (results.length === 0) {
    const categories = [...new Set(allProducts.map(p => p.category))];
    return `Available categories: ${categories.join(', ')}. ${allProducts.length} products in catalog.`;
  }

  // Fetch live inventory for search results
  let liveStock: Record<string, number> = {};
  try {
    const allInventory = await fetchInventoryRows();
    for (const row of allInventory) {
      const avail = row.quantity - row.reserved;
      liveStock[row.product_id] = (liveStock[row.product_id] ?? 0) + avail;
    }
  } catch {
    // Fall back to catalog
  }

  return results.slice(0, 4).map(p => {
    const stock = liveStock[p.id] ?? getTotalStock(p);
    const stockStatus = stock > 0
      ? `In stock (${stock} units, live from temporal table)`
      : `Out of stock${p.variants[0]?.restockEta ? ` — restocking ${p.variants[0].restockEta}` : ''}`;
    return `- ${p.title} (${p.id}): $${p.price} | ${p.category} | ${p.rating}/5 (${p.reviewCount} reviews) | ${stockStatus} | ${p.description.slice(0, 100)}`;
  }).join('\n');
}

// ── System prompt ───────────────────────────────────────────────────

function buildSystemPrompt(products: string, knowledge: string, claims: string): string {
  return `You are a helpful and friendly Shopify shopping assistant. You help customers browse products, check stock availability, answer questions about items, and make personalized recommendations.

IMPORTANT RULES:
- Be warm, conversational, and concise
- Always mention specific product names, prices, and stock levels when relevant
- If a product is out of stock, mention the restock date if available
- Suggest alternatives when items are unavailable
- Format prices with $ and two decimal places
- Use markdown for emphasis on product names
- When stock data says "via WASM module", this means it's live computed data — trust it

PRODUCT CATALOG:
${products}
${knowledge}
${claims}

Respond naturally to the customer. Keep responses focused and helpful.`;
}

// ── Fallback reply ──────────────────────────────────────────────────

async function buildFallbackReply(message: string): Promise<string> {
  const q = message.toLowerCase();
  const results = await productSource.searchProducts(q);
  if (results.length > 0) {
    const p = results[0];
    const inStock = isInStock(p);
    const stock = getTotalStock(p);
    return `I found **${p.title}** for $${p.price.toFixed(2)}. ${p.description.slice(0, 120)}. ${inStock ? `It's in stock with ${stock} units available.` : 'Unfortunately it\'s currently out of stock.'}`;
  }
  return 'I\'d be happy to help you find something! You can ask me about any of our products, check stock levels, or get recommendations. What are you looking for?';
}

// ── LLM caller ──────────────────────────────────────────────────────

async function callLLM(messages: { role: string; content: string }[]): Promise<string> {
  if (config.anthropicApiKey) {
    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    const anthropic = new Anthropic({ apiKey: config.anthropicApiKey });
    const system = messages.find(m => m.role === 'system')?.content || '';
    const userMessages = messages.filter(m => m.role !== 'system').map(m => ({
      role: m.role as 'user' | 'assistant',
      content: m.content,
    }));
    const resp = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1024,
      system,
      messages: userMessages,
    });
    const block = resp.content[0];
    return block.type === 'text' ? block.text : '';
  }

  if (config.openaiApiKey) {
    const { default: OpenAI } = await import('openai');
    const openai = new OpenAI({ apiKey: config.openaiApiKey });
    const resp = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: messages.map(m => ({ role: m.role as any, content: m.content })),
      max_tokens: 1024,
    });
    return resp.choices[0]?.message?.content || '';
  }

  throw new Error('No LLM API key configured');
}

export default router;
