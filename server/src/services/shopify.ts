/**
 * Product source abstraction.
 *
 * Two implementations:
 *   - StaticCatalogSource: uses the built-in demo catalog (no Shopify account needed)
 *   - ShopifyAPISource: connects to a real Shopify store via the Admin API
 *
 * Routes consume the ProductSource interface — swapping between them
 * requires only changing env vars, no code changes.
 */
import { config } from '../config.js';
import {
  catalog, findProduct, searchProducts as searchCatalog,
  getByCategory, getCategories as getCatalogCategories,
  getTotalStock, isInStock,
  type Product, type Variant,
} from '../data/catalog.js';

// ── Interface ───────────────────────────────────────────────────────

export interface ProductSource {
  getProducts(): Promise<Product[]>;
  getProduct(id: string): Promise<Product | null>;
  searchProducts(query: string): Promise<Product[]>;
  getCategories(): Promise<string[]>;
  getByCategory(category: string): Promise<Product[]>;
}

// ── Static catalog implementation ───────────────────────────────────

class StaticCatalogSource implements ProductSource {
  async getProducts() { return catalog; }
  async getProduct(id: string) { return findProduct(id) ?? null; }
  async searchProducts(query: string) { return searchCatalog(query); }
  async getCategories() { return getCatalogCategories(); }
  async getByCategory(category: string) { return getByCategory(category); }
}

// ── Shopify Admin API implementation ────────────────────────────────

const API_VERSION = '2024-10';

class ShopifyAPISource implements ProductSource {
  private storeUrl: string;
  private accessToken: string;

  constructor(storeUrl: string, accessToken: string) {
    // Normalize: remove trailing slash
    this.storeUrl = storeUrl.replace(/\/+$/, '');
    this.accessToken = accessToken;
  }

  private async shopifyFetch<T>(path: string, params?: Record<string, string>): Promise<T> {
    const url = new URL(`/admin/api/${API_VERSION}${path}`, this.storeUrl);
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        url.searchParams.set(k, v);
      }
    }

    const res = await fetch(url.toString(), {
      headers: {
        'X-Shopify-Access-Token': this.accessToken,
        'Content-Type': 'application/json',
      },
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Shopify API ${res.status}: ${body.slice(0, 200)}`);
    }

    return res.json();
  }

  async getProducts(): Promise<Product[]> {
    const data = await this.shopifyFetch<{ products: ShopifyProduct[] }>(
      '/products.json',
      { limit: '250', status: 'active' },
    );
    return data.products.map(mapShopifyProduct);
  }

  async getProduct(id: string): Promise<Product | null> {
    try {
      const data = await this.shopifyFetch<{ product: ShopifyProduct }>(
        `/products/${id}.json`,
      );
      return mapShopifyProduct(data.product);
    } catch (err: any) {
      if (err.message.includes('404')) return null;
      throw err;
    }
  }

  async searchProducts(query: string): Promise<Product[]> {
    const data = await this.shopifyFetch<{ products: ShopifyProduct[] }>(
      '/products.json',
      { title: query, limit: '20' },
    );
    return data.products.map(mapShopifyProduct);
  }

  async getCategories(): Promise<string[]> {
    const data = await this.shopifyFetch<{ custom_collections: { title: string }[] }>(
      '/custom_collections.json',
      { limit: '100' },
    );
    const custom = data.custom_collections.map(c => c.title);

    const smart = await this.shopifyFetch<{ smart_collections: { title: string }[] }>(
      '/smart_collections.json',
      { limit: '100' },
    );
    const smartTitles = smart.smart_collections.map(c => c.title);

    return [...new Set([...custom, ...smartTitles])];
  }

  async getByCategory(category: string): Promise<Product[]> {
    // Find collection by title
    const collections = await this.shopifyFetch<{ custom_collections: { id: number; title: string }[] }>(
      '/custom_collections.json',
      { title: category },
    );
    const collection = collections.custom_collections.find(
      c => c.title.toLowerCase() === category.toLowerCase(),
    );
    if (!collection) return [];

    // Get products in that collection
    const data = await this.shopifyFetch<{ products: ShopifyProduct[] }>(
      `/collections/${collection.id}/products.json`,
      { limit: '100' },
    );
    return data.products.map(mapShopifyProduct);
  }
}

// ── Shopify response types ──────────────────────────────────────────

interface ShopifyProduct {
  id: number;
  title: string;
  body_html: string;
  vendor: string;
  product_type: string;
  tags: string;
  images: { src: string }[];
  variants: ShopifyVariant[];
}

interface ShopifyVariant {
  id: number;
  title: string;
  sku: string;
  price: string;
  compare_at_price: string | null;
  inventory_quantity: number;
  inventory_management: string | null;
}

// ── Mapper ──────────────────────────────────────────────────────────

function mapShopifyProduct(sp: ShopifyProduct): Product {
  // Strip HTML from description
  const description = sp.body_html
    ? sp.body_html.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').trim()
    : '';

  const tags = sp.tags
    ? sp.tags.split(',').map(t => t.trim().toLowerCase()).filter(Boolean)
    : [];

  const firstVariant = sp.variants[0];
  const price = firstVariant ? parseFloat(firstVariant.price) : 0;
  const compareAtPrice = firstVariant?.compare_at_price
    ? parseFloat(firstVariant.compare_at_price)
    : undefined;

  const variants: Variant[] = sp.variants.map(v => ({
    id: String(v.id),
    title: v.title,
    sku: v.sku || `SKU-${v.id}`,
    price: parseFloat(v.price),
    inventory: Math.max(0, v.inventory_quantity),
    reserved: 0, // Shopify doesn't expose reserved count via REST
    warehouse: 'default',
  }));

  return {
    id: String(sp.id),
    title: sp.title,
    description,
    category: sp.product_type || 'Uncategorized',
    tags,
    price,
    compareAtPrice: compareAtPrice && compareAtPrice > price ? compareAtPrice : undefined,
    currency: 'USD',
    images: sp.images.map(img => img.src),
    variants,
    vendor: sp.vendor,
    rating: 0, // Shopify doesn't have built-in ratings
    reviewCount: 0,
  };
}

// ── Factory ─────────────────────────────────────────────────────────

export function createProductSource(): ProductSource {
  if (config.shopifyStoreUrl && config.shopifyAccessToken) {
    console.log(`[shopify] Using Shopify Admin API → ${config.shopifyStoreUrl}`);
    return new ShopifyAPISource(config.shopifyStoreUrl, config.shopifyAccessToken);
  }
  console.log('[shopify] Using static demo catalog (set SHOPIFY_STORE_URL to connect a real store)');
  return new StaticCatalogSource();
}

// Re-export utility functions
export { getTotalStock, isInStock, type Product, type Variant };
