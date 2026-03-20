/**
 * WASM module integration — calls the shopify-stock-agent functions
 * running inside minns via callModuleFunction().
 *
 * All args are MessagePack-encoded, base64-encoded on the wire.
 * Results are decoded the same way.
 */
import { encode, decode } from '@msgpack/msgpack';
import { createClient } from 'minns-sdk';
import { config } from '../config.js';

const MODULE_NAME = 'shopify-stock-agent';

const client = createClient(config.minnsApiKey, {
  agentId: config.agentId,
  sessionId: config.sessionId,
});

// ── Types matching the Rust structs ─────────────────────────────────

export interface InventoryRow {
  variant_id: string;
  product_id: string;
  sku: string;
  title: string;
  quantity: number;
  reserved: number;
  warehouse: string;
  restock_eta: string | null;
}

export interface ProductRow {
  product_id: string;
  title: string;
  category: string;
  tags: string[];
  price_cents: number;
  rating: number;
  review_count: number;
}

// ── check_stock ─────────────────────────────────────────────────────

export interface CheckStockResult {
  product_id: string;
  total_available: number;
  total_quantity: number;
  in_stock: boolean;
  variants: {
    variant_id: string;
    sku: string;
    title: string;
    quantity: number;
    reserved: number;
    available: number;
    warehouse: string;
    restock_eta: string | null;
    status: string;
  }[];
  summary: string;
}

export async function wasmCheckStock(
  productId: string,
  inventoryRows: InventoryRow[],
): Promise<CheckStockResult> {
  const args = { product_id: productId, rows: inventoryRows };
  return callWasm<CheckStockResult>('check_stock', args);
}

// ── recommend ───────────────────────────────────────────────────────

export interface RecommendResult {
  recommendations: {
    product_id: string;
    title: string;
    score: number;
    price_cents: number;
    in_stock: boolean;
    available: number;
    reason: string;
  }[];
  strategy: string;
  total_considered: number;
}

export async function wasmRecommend(opts: {
  products: ProductRow[];
  inventory: InventoryRow[];
  category?: string;
  tags?: string[];
  limit?: number;
  exclude_out_of_stock?: boolean;
  boost_low_stock?: boolean;
}): Promise<RecommendResult> {
  return callWasm<RecommendResult>('recommend', opts);
}

// ── low_stock_alert ─────────────────────────────────────────────────

export interface LowStockResult {
  items: {
    product_id: string;
    variant_id: string;
    title: string;
    available: number;
    quantity: number;
    warehouse: string;
    restock_eta: string | null;
    severity: string;
  }[];
  scanned: number;
  critical_count: number;
  warning_count: number;
  low_count: number;
}

export async function wasmLowStockAlert(
  inventoryRows: InventoryRow[],
  threshold?: number,
): Promise<LowStockResult> {
  const args = { rows: inventoryRows, threshold: threshold ?? 10 };
  return callWasm<LowStockResult>('low_stock_alert', args);
}

// ── Core caller ─────────────────────────────────────────────────────

async function callWasm<T>(functionName: string, args: unknown): Promise<T> {
  // Encode args: JS object -> MessagePack -> base64
  const msgpackBytes = encode(args);
  const argsBase64 = bufferToBase64(msgpackBytes);

  // Call the WASM function inside minns
  const response = await client.callModuleFunction(
    MODULE_NAME,
    functionName,
    argsBase64,
  );

  // Decode result: base64 -> MessagePack -> JS object
  const resultBytes = base64ToBuffer((response as any).result_base64);
  const result = decode(resultBytes) as T;

  // Check for error response from WASM
  if (result && typeof result === 'object' && 'error' in result) {
    throw new Error(`WASM ${functionName}: ${(result as any).error}`);
  }

  return result;
}

// ── Helpers ──────────────────────────────────────────────────────────

function bufferToBase64(buf: Uint8Array): string {
  return Buffer.from(buf).toString('base64');
}

function base64ToBuffer(b64: string): Uint8Array {
  return new Uint8Array(Buffer.from(b64, 'base64'));
}

// ── Temporal table queries ──────────────────────────────────────────

/** Fetch all inventory rows from the temporal table */
export async function fetchInventoryRows(productId?: string): Promise<InventoryRow[]> {
  const query = productId
    ? `FROM inventory WHERE inventory.product_id = "${productId}" RETURN inventory.variant_id, inventory.product_id, inventory.sku, inventory.title, inventory.quantity, inventory.reserved, inventory.warehouse, inventory.restock_eta`
    : `FROM inventory RETURN inventory.variant_id, inventory.product_id, inventory.sku, inventory.title, inventory.quantity, inventory.reserved, inventory.warehouse, inventory.restock_eta`;

  const result = await client.executeQuery(query);
  return result.rows.map((row: any[]) => ({
    variant_id: String(row[0]),
    product_id: String(row[1]),
    sku: String(row[2]),
    title: String(row[3]),
    quantity: Number(row[4]),
    reserved: Number(row[5]),
    warehouse: String(row[6]),
    restock_eta: row[7] ? String(row[7]) : null,
  }));
}

/** Fetch all product rows from the temporal table */
export async function fetchProductRows(): Promise<ProductRow[]> {
  const query = 'FROM products RETURN products.product_id, products.title, products.category, products.tags, products.price_cents, products.rating, products.review_count';
  const result = await client.executeQuery(query);
  return result.rows.map((row: any[]) => ({
    product_id: String(row[0]),
    title: String(row[1]),
    category: String(row[2]),
    tags: String(row[3]).split(','),
    price_cents: Number(row[4]),
    rating: Number(row[5]),
    review_count: Number(row[6]),
  }));
}
