/**
 * Seed script — imports the product catalog into minns:
 *   1. Graph nodes + edges (for NLQ / graph queries)
 *   2. `products` temporal table (product metadata)
 *   3. `inventory` temporal table (per-variant stock levels)
 *   4. Conversation ingestion (for claim extraction)
 *   5. WASM module upload (if built)
 *
 * Run: npm run seed -w server
 */
import { createClient } from 'minns-sdk';
import { readFileSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { config } from './config.js';
import { catalog } from './data/catalog.js';
import { createProductSource, getTotalStock, type Product } from './services/shopify.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

async function seed() {
  const client = createClient(config.minnsApiKey, {
    agentId: config.agentId,
    sessionId: config.sessionId,
  });

  console.log('Seeding Shopify agent data into minns...\n');

  // ── Load products (from Shopify API or static catalog) ────────────
  const source = createProductSource();
  let products: Product[];
  try {
    products = await source.getProducts();
    console.log(`Loaded ${products.length} products from ${config.shopifyStoreUrl ? 'Shopify API' : 'static catalog'}\n`);
  } catch (err: any) {
    console.log(`Failed to load from Shopify API: ${err.message}`);
    console.log('Falling back to static catalog\n');
    products = catalog;
  }

  // ── 1. Import product catalog as graph nodes + edges ─────────────
  console.log('1. Importing product graph...');

  const nodes = products.flatMap(p => [
    {
      name: p.title,
      type: 'concept' as const,
      properties: {
        concept_type: 'product',
        product_id: p.id,
        category: p.category,
        price: p.price,
        rating: p.rating,
        vendor: p.vendor,
        confidence: 0.99,
      },
    },
    {
      name: p.category,
      type: 'concept' as const,
      properties: { concept_type: 'category', confidence: 0.95 },
    },
    {
      name: p.vendor,
      type: 'concept' as const,
      properties: { concept_type: 'vendor', confidence: 0.95 },
    },
    ...p.tags.map(tag => ({
      name: tag,
      type: 'concept' as const,
      properties: { concept_type: 'tag', confidence: 0.90 },
    })),
  ]);

  const edges = products.flatMap(p => [
    {
      source: p.title,
      target: p.category,
      type: 'association' as const,
      label: 'belongs_to_category',
      weight: 0.95,
    },
    {
      source: p.title,
      target: p.vendor,
      type: 'association' as const,
      label: 'made_by',
      weight: 0.9,
    },
    ...p.tags.map(tag => ({
      source: p.title,
      target: tag,
      type: 'association' as const,
      label: 'tagged',
      weight: 0.8,
    })),
  ]);

  try {
    const graphResult = await client.importGraph({ nodes, edges });
    console.log(`   Nodes: ${graphResult.nodes_created}, Edges: ${graphResult.edges_created}, Deduped: ${graphResult.nodes_deduplicated}`);
  } catch (err: any) {
    console.log(`   Graph import: ${err.message}`);
  }

  // ── 2. Create products temporal table ─────────────────────────────
  console.log('\n2. Creating products table...');

  try {
    await client.createTable({
      name: 'products',
      columns: [
        { name: 'product_id', col_type: 'String', nullable: false },
        { name: 'title', col_type: 'String', nullable: false },
        { name: 'category', col_type: 'String', nullable: false },
        { name: 'tags', col_type: 'String', nullable: false },
        { name: 'price_cents', col_type: 'Int64', nullable: false },
        { name: 'rating', col_type: 'Float64', nullable: false },
        { name: 'review_count', col_type: 'Int64', nullable: false },
        { name: 'vendor', col_type: 'String', nullable: false },
        { name: 'description', col_type: 'String', nullable: false },
      ],
      constraints: [{ PrimaryKey: ['product_id'] }],
    });
    console.log('   Table created.');
  } catch (err: any) {
    console.log(`   Table: ${err.message}`);
  }

  // Insert product rows
  for (const p of products) {
    try {
      await client.insertRows('products', {
        values: [
          p.id,
          p.title,
          p.category,
          p.tags.join(','),
          Math.round(p.price * 100),
          p.rating,
          p.reviewCount,
          p.vendor,
          p.description,
        ],
      });
    } catch {
      // Row may already exist
    }
  }
  console.log(`   Inserted ${products.length} product rows.`);

  // ── 3. Create inventory temporal table ────────────────────────────
  console.log('\n3. Creating inventory table...');

  try {
    await client.createTable({
      name: 'inventory',
      columns: [
        { name: 'variant_id', col_type: 'String', nullable: false },
        { name: 'product_id', col_type: 'String', nullable: false },
        { name: 'sku', col_type: 'String', nullable: false },
        { name: 'title', col_type: 'String', nullable: false },
        { name: 'quantity', col_type: 'Int64', nullable: false },
        { name: 'reserved', col_type: 'Int64', nullable: false },
        { name: 'warehouse', col_type: 'String', nullable: false },
        { name: 'restock_eta', col_type: 'String', nullable: true },
      ],
      constraints: [{ PrimaryKey: ['variant_id'] }],
    });
    console.log('   Table created.');
  } catch (err: any) {
    console.log(`   Table: ${err.message}`);
  }

  // Insert inventory rows
  let variantCount = 0;
  for (const product of products) {
    for (const variant of product.variants) {
      try {
        await client.insertRows('inventory', {
          values: [
            variant.id,
            product.id,
            variant.sku,
            `${product.title} - ${variant.title}`,
            variant.inventory,
            variant.reserved,
            variant.warehouse,
            variant.restockEta || null,
          ],
        });
        variantCount++;
      } catch {
        // Row may already exist
      }
    }
  }
  console.log(`   Inserted ${variantCount} inventory rows.`);

  // ── 4. Ingest product descriptions as conversation data ───────────
  console.log('\n4. Ingesting product knowledge...');

  const messages = products.map(p => {
    const totalStock = p.variants.reduce((sum, v) => sum + v.inventory, 0);
    return {
      role: 'user' as const,
      content: `Product: ${p.title} (${p.id}). Category: ${p.category}. Price: $${p.price}. Tags: ${p.tags.join(', ')}. ${p.description}. Vendor: ${p.vendor}. Rating: ${p.rating}/5 (${p.reviewCount} reviews). ${totalStock > 0 ? `In stock (${totalStock} units)` : `Out of stock${p.variants[0]?.restockEta ? `, restocking ${p.variants[0].restockEta}` : ''}`}.`,
    };
  });

  try {
    const ingestResult = await client.ingestConversations({
      case_id: 'shopify-catalog-2026',
      sessions: [{
        session_id: 'catalog-import',
        topic: 'Product catalog and inventory',
        messages,
      }],
    });
    console.log(`   Messages: ${ingestResult.events_submitted}, Facts: ${ingestResult.compaction?.facts_extracted ?? 0}`);
  } catch (err: any) {
    console.log(`   Ingest: ${err.message}`);
  }

  // ── 5. Upload WASM module (if built) ──────────────────────────────
  console.log('\n5. Uploading WASM module...');

  const wasmB64Path = resolve(__dirname, '../../wasm/target/shopify_stock_agent.wasm.b64');
  if (existsSync(wasmB64Path)) {
    try {
      const wasmBase64 = readFileSync(wasmB64Path, 'utf-8').trim();
      const mod = await client.uploadModule({
        name: 'shopify-stock-agent',
        wasm_base64: wasmBase64,
        permissions: [
          'table:products:read',
          'table:inventory:read',
          'graph:query',
        ],
      });
      console.log(`   Uploaded! Functions: ${mod.functions?.join(', ') ?? 'unknown'}`);
    } catch (err: any) {
      console.log(`   Upload: ${err.message}`);
    }
  } else {
    console.log('   WASM not built yet. Run: cd wasm && bash build.sh');
  }

  console.log('\nSeed complete!');
  await client.destroy();
}

seed().catch(console.error);
