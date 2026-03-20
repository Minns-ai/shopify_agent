const BASE = '/api';

async function fetchJson<T>(url: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${url}`, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
  });
  if (!res.ok) {
    let msg = '';
    try { const body = await res.json(); msg = body.error || ''; } catch {}
    throw new Error(msg || `Request failed (${res.status})`);
  }
  return res.json();
}

// ── Products ─────────────────────────────────────────────────────────

export interface ProductSummary {
  id: string;
  title: string;
  description: string;
  category: string;
  tags: string[];
  price: number;
  compareAtPrice?: number;
  currency: string;
  images: string[];
  vendor: string;
  rating: number;
  reviewCount: number;
  inStock: boolean;
  totalStock: number;
  variantCount: number;
  restockEta: string | null;
}

export interface Category {
  name: string;
  count: number;
  inStockCount: number;
}

export function getProducts(): Promise<ProductSummary[]> {
  return fetchJson('/products');
}

export function getCategories(): Promise<Category[]> {
  return fetchJson('/products/categories');
}

export function searchProducts(q: string): Promise<ProductSummary[]> {
  return fetchJson(`/products/search?q=${encodeURIComponent(q)}`);
}

export function getProduct(id: string): Promise<ProductSummary & { variants: any[] }> {
  return fetchJson(`/products/${id}`);
}

// ── Chat ─────────────────────────────────────────────────────────────

export interface ChatResponse {
  reply: string;
  sessionId: string;
}

export function sendMessage(message: string, sessionId?: string): Promise<ChatResponse> {
  return fetchJson('/chat', {
    method: 'POST',
    body: JSON.stringify({ message, sessionId }),
  });
}

// ── Health ────────────────────────────────────────────────────────────

export interface HealthStatus {
  status: string;
  minns: boolean;
  llm: boolean;
  is_healthy: boolean;
}

export function getHealth(): Promise<HealthStatus> {
  return fetchJson('/health');
}
