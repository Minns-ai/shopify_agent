import { Router } from 'express';
import { sanitizeProductId } from '../utils/sanitize.js';
import { createProductSource, getTotalStock, isInStock } from '../services/shopify.js';
import {
  wasmCheckStock, wasmLowStockAlert,
  fetchInventoryRows,
  type InventoryRow,
} from '../services/wasm.js';

const router = Router();
const productSource = createProductSource();

// ── Helpers ──────────────────────────────────────────────────────────

/** Fetch inventory and compute stock via WASM, with fallback to catalog */
async function getStockForProduct(productId: string): Promise<{
  totalStock: number;
  inStock: boolean;
  variants: any[];
  summary: string;
  source: string;
}> {
  try {
    const rows = await fetchInventoryRows(productId);
    if (rows.length > 0) {
      const result = await wasmCheckStock(productId, rows);
      return {
        totalStock: result.total_available,
        inStock: result.in_stock,
        variants: result.variants,
        summary: result.summary,
        source: 'wasm+temporal_table',
      };
    }
  } catch {
    // WASM or temporal table unavailable
  }

  // Fallback to static catalog
  const product = await productSource.getProduct(productId);
  if (!product) return { totalStock: 0, inStock: false, variants: [], summary: 'Product not found', source: 'not_found' };
  const total = getTotalStock(product);
  return {
    totalStock: total,
    inStock: isInStock(product),
    variants: product.variants.map(v => ({
      variant_id: v.id,
      sku: v.sku,
      title: v.title,
      quantity: v.inventory,
      reserved: v.reserved,
      available: v.inventory - v.reserved,
      warehouse: v.warehouse,
      restock_eta: v.restockEta ?? null,
      status: v.inventory === 0 ? 'out_of_stock' : v.inventory - v.reserved <= 5 ? 'low_stock' : 'in_stock',
    })),
    summary: isInStock(product) ? `${total} units available` : 'Out of stock',
    source: 'catalog_fallback',
  };
}

/** Fetch all inventory and run WASM low_stock_alert */
async function getLowStockAlerts(): Promise<Map<string, string>> {
  const severityMap = new Map<string, string>();
  try {
    const allRows = await fetchInventoryRows();
    const result = await wasmLowStockAlert(allRows);
    for (const item of result.items) {
      // Use worst severity per product
      const existing = severityMap.get(item.product_id);
      if (!existing || severityRank(item.severity) > severityRank(existing)) {
        severityMap.set(item.product_id, item.severity);
      }
    }
  } catch {
    // WASM unavailable
  }
  return severityMap;
}

function severityRank(s: string): number {
  if (s === 'critical') return 3;
  if (s === 'warning') return 2;
  if (s === 'low') return 1;
  return 0;
}

// ── Routes ──────────────────────────────────────────────────────────

// GET /products — list all with live stock from WASM + temporal tables
router.get('/products', async (_req, res) => {
  try {
    const products = await productSource.getProducts();
    const lowStock = await getLowStockAlerts();

    // Batch fetch all inventory for stock computation
    let allInventory: InventoryRow[] = [];
    try { allInventory = await fetchInventoryRows(); } catch {}

    const stockByProduct = new Map<string, number>();
    for (const row of allInventory) {
      const avail = row.quantity - row.reserved;
      stockByProduct.set(row.product_id, (stockByProduct.get(row.product_id) ?? 0) + avail);
    }

    const result = products.map(p => {
      const liveStock = stockByProduct.get(p.id);
      const total = liveStock ?? getTotalStock(p);
      const inStock = total > 0;

      return {
        id: p.id,
        title: p.title,
        description: p.description,
        category: p.category,
        tags: p.tags,
        price: p.price,
        compareAtPrice: p.compareAtPrice,
        currency: p.currency,
        images: p.images,
        vendor: p.vendor,
        rating: p.rating,
        reviewCount: p.reviewCount,
        inStock,
        totalStock: total,
        variantCount: p.variants.length,
        restockEta: p.variants.find(v => v.restockEta)?.restockEta ?? null,
        stockSeverity: lowStock.get(p.id) ?? (inStock ? 'ok' : 'critical'),
        source: liveStock !== undefined ? 'temporal_table' : 'catalog_fallback',
      };
    });
    res.json(result);
  } catch (err: any) {
    console.error('[products] Error:', err.message);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

// GET /products/categories
router.get('/products/categories', async (_req, res) => {
  try {
    const categories = await productSource.getCategories();
    const products = await productSource.getProducts();

    const result = categories.map(cat => {
      const items = products.filter(p => p.category === cat);
      return {
        name: cat,
        count: items.length,
        inStockCount: items.filter(isInStock).length,
      };
    });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

// GET /products/search?q=...
router.get('/products/search', async (req, res) => {
  const q = String(req.query.q || '');
  if (!q) { res.json([]); return; }

  try {
    const results = await productSource.searchProducts(q);
    const data = results.map(p => ({
      id: p.id,
      title: p.title,
      category: p.category,
      price: p.price,
      rating: p.rating,
      inStock: isInStock(p),
      totalStock: getTotalStock(p),
    }));
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: 'Search failed' });
  }
});

// GET /products/:id — single product with WASM-computed stock
router.get('/products/:id', async (req, res) => {
  try {
    const id = sanitizeProductId(req.params.id);
    const product = await productSource.getProduct(id);
    if (!product) { res.status(404).json({ error: 'Product not found' }); return; }

    const stock = await getStockForProduct(id);

    res.json({
      ...product,
      inStock: stock.inStock,
      totalStock: stock.totalStock,
      stockSummary: stock.summary,
      stockSource: stock.source,
      liveVariants: stock.variants,
    });
  } catch (err: any) {
    if (err.message.includes('Invalid product ID')) {
      res.status(400).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: 'Failed to fetch product' });
  }
});

// GET /products/:id/stock — per-variant stock from WASM + temporal table
router.get('/products/:id/stock', async (req, res) => {
  try {
    const id = sanitizeProductId(req.params.id);
    const product = await productSource.getProduct(id);
    if (!product) { res.status(404).json({ error: 'Product not found' }); return; }

    const stock = await getStockForProduct(id);

    res.json({
      productId: id,
      title: product.title,
      inStock: stock.inStock,
      totalAvailable: stock.totalStock,
      summary: stock.summary,
      source: stock.source,
      variants: stock.variants,
    });
  } catch (err: any) {
    if (err.message.includes('Invalid product ID')) {
      res.status(400).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: 'Failed to fetch stock' });
  }
});

export default router;
