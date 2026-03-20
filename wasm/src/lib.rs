//! Shopify Stock Agent — WASM module for minns
//!
//! Pure computation module: receives inventory data from temporal tables
//! as input, returns computed results. No embedded catalog — all data
//! comes from the caller who queries minns temporal tables first.
//!
//! Exported functions (called via `client.callModuleFunction()`):
//!   - `check_stock`     — given variant rows, computes availability summary
//!   - `recommend`       — given product rows + filters, scores and ranks
//!   - `low_stock_alert` — given inventory rows + threshold, classifies severity
//!
//! Args and return values are MessagePack-encoded (base64 on the wire).

use serde::{Deserialize, Serialize};

// ── Input Types (populated from temporal table rows) ────────────────

#[derive(Deserialize)]
struct InventoryRow {
    variant_id: String,
    product_id: String,
    sku: String,
    title: String,
    quantity: i64,
    reserved: i64,
    warehouse: String,
    restock_eta: Option<String>,
}

#[derive(Deserialize)]
struct ProductRow {
    product_id: String,
    title: String,
    category: String,
    tags: Vec<String>,
    price_cents: u64,
    rating: f64,
    review_count: u32,
}

// ── check_stock ─────────────────────────────────────────────────────

#[derive(Deserialize)]
struct CheckStockArgs {
    product_id: String,
    rows: Vec<InventoryRow>,
}

#[derive(Serialize)]
struct VariantStock {
    variant_id: String,
    sku: String,
    title: String,
    quantity: i64,
    reserved: i64,
    available: i64,
    warehouse: String,
    restock_eta: Option<String>,
    status: String,
}

#[derive(Serialize)]
struct CheckStockResult {
    product_id: String,
    total_available: i64,
    total_quantity: i64,
    in_stock: bool,
    variants: Vec<VariantStock>,
    summary: String,
}

#[no_mangle]
pub extern "C" fn check_stock(ptr: *const u8, len: usize) -> u64 {
    let input = unsafe { std::slice::from_raw_parts(ptr, len) };
    let args: CheckStockArgs = match rmp_serde::from_slice(input) {
        Ok(a) => a,
        Err(_) => return encode_error("invalid msgpack input"),
    };

    let matching: Vec<&InventoryRow> = args.rows.iter()
        .filter(|r| r.product_id == args.product_id)
        .collect();

    if matching.is_empty() {
        return encode_error("no inventory rows found for product");
    }

    let variants: Vec<VariantStock> = matching.iter().map(|r| {
        let available = r.quantity - r.reserved;
        let status = if r.quantity == 0 {
            "out_of_stock".to_string()
        } else if available <= 0 {
            "fully_reserved".to_string()
        } else if available <= 5 {
            "low_stock".to_string()
        } else {
            "in_stock".to_string()
        };
        VariantStock {
            variant_id: r.variant_id.clone(),
            sku: r.sku.clone(),
            title: r.title.clone(),
            quantity: r.quantity,
            reserved: r.reserved,
            available,
            warehouse: r.warehouse.clone(),
            restock_eta: r.restock_eta.clone(),
            status,
        }
    }).collect();

    let total_available: i64 = variants.iter().map(|v| v.available.max(0)).sum();
    let total_quantity: i64 = variants.iter().map(|v| v.quantity).sum();
    let in_stock = total_available > 0;

    let summary = if !in_stock {
        let eta = variants.iter().find_map(|v| v.restock_eta.as_ref());
        match eta {
            Some(date) => format!("Out of stock. Restocking expected {}", date),
            None => "Out of stock. No restock date available.".to_string(),
        }
    } else if total_available <= 10 {
        format!("Low stock — only {} units available across {} variants", total_available, variants.len())
    } else {
        format!("{} units available across {} variants", total_available, variants.len())
    };

    encode_result(&CheckStockResult {
        product_id: args.product_id,
        total_available,
        total_quantity,
        in_stock,
        variants,
        summary,
    })
}

// ── recommend ───────────────────────────────────────────────────────

#[derive(Deserialize)]
struct RecommendArgs {
    products: Vec<ProductRow>,
    inventory: Vec<InventoryRow>,
    category: Option<String>,
    tags: Option<Vec<String>>,
    limit: Option<usize>,
    exclude_out_of_stock: Option<bool>,
    boost_low_stock: Option<bool>,
}

#[derive(Serialize)]
struct Recommendation {
    product_id: String,
    title: String,
    score: f64,
    price_cents: u64,
    in_stock: bool,
    available: i64,
    reason: String,
}

#[derive(Serialize)]
struct RecommendResult {
    recommendations: Vec<Recommendation>,
    strategy: String,
    total_considered: usize,
}

#[no_mangle]
pub extern "C" fn recommend(ptr: *const u8, len: usize) -> u64 {
    let input = unsafe { std::slice::from_raw_parts(ptr, len) };
    let args: RecommendArgs = match rmp_serde::from_slice(input) {
        Ok(a) => a,
        Err(_) => return encode_error("invalid msgpack input"),
    };

    let limit = args.limit.unwrap_or(5);
    let exclude_oos = args.exclude_out_of_stock.unwrap_or(false);
    let boost_low = args.boost_low_stock.unwrap_or(false);

    // Build stock lookup: product_id -> total available
    let mut stock_map: std::collections::HashMap<String, i64> = std::collections::HashMap::new();
    for row in &args.inventory {
        *stock_map.entry(row.product_id.clone()).or_insert(0) += row.quantity - row.reserved;
    }

    let total_considered = args.products.len();

    // Filter and score
    let mut scored: Vec<(f64, &ProductRow, i64)> = args.products.iter()
        .filter(|p| {
            let avail = *stock_map.get(&p.product_id).unwrap_or(&0);
            if exclude_oos && avail <= 0 { return false; }
            if let Some(ref cat) = args.category {
                if !p.category.eq_ignore_ascii_case(cat) { return false; }
            }
            if let Some(ref tags) = args.tags {
                let has_match = tags.iter().any(|t| {
                    p.tags.iter().any(|pt| pt.eq_ignore_ascii_case(t))
                });
                if !has_match { return false; }
            }
            true
        })
        .map(|p| {
            let avail = *stock_map.get(&p.product_id).unwrap_or(&0);
            // Score: rating (0-5 normalized) + tag match bonus + scarcity boost
            let mut score = p.rating / 5.0;

            // Tag match bonus
            if let Some(ref tags) = args.tags {
                let match_count = tags.iter()
                    .filter(|t| p.tags.iter().any(|pt| pt.eq_ignore_ascii_case(t)))
                    .count();
                score += 0.1 * match_count as f64;
            }

            // Review volume bonus (log scale)
            score += (p.review_count as f64 + 1.0).ln() / 20.0;

            // Scarcity boost: low stock items get urgency bonus
            if boost_low && avail > 0 && avail <= 10 {
                score += 0.15;
            }

            // Penalize out of stock
            if avail <= 0 {
                score *= 0.5;
            }

            (score, p, avail)
        })
        .collect();

    scored.sort_by(|a, b| b.0.partial_cmp(&a.0).unwrap_or(std::cmp::Ordering::Equal));
    scored.truncate(limit);

    let strategy = if args.tags.is_some() { "tag_relevance" }
        else if args.category.is_some() { "category_top_rated" }
        else { "global_top_rated" };

    let recommendations = scored.iter().map(|(score, p, avail)| {
        let reason = if *avail <= 0 {
            "Currently out of stock — check back soon".to_string()
        } else if *avail <= 5 {
            format!("Only {} left — selling fast!", avail)
        } else if p.rating >= 4.7 {
            format!("Top rated at {}/5 with {} reviews", p.rating, p.review_count)
        } else {
            format!("Rated {}/5 by {} customers", p.rating, p.review_count)
        };

        Recommendation {
            product_id: p.product_id.clone(),
            title: p.title.clone(),
            score: *score,
            price_cents: p.price_cents,
            in_stock: *avail > 0,
            available: *avail,
            reason,
        }
    }).collect();

    encode_result(&RecommendResult {
        recommendations,
        strategy: strategy.to_string(),
        total_considered,
    })
}

// ── low_stock_alert ─────────────────────────────────────────────────

#[derive(Deserialize)]
struct LowStockArgs {
    rows: Vec<InventoryRow>,
    threshold: Option<i64>,
}

#[derive(Serialize)]
struct LowStockItem {
    product_id: String,
    variant_id: String,
    title: String,
    available: i64,
    quantity: i64,
    warehouse: String,
    restock_eta: Option<String>,
    severity: String,
}

#[derive(Serialize)]
struct LowStockResult {
    items: Vec<LowStockItem>,
    scanned: usize,
    critical_count: usize,
    warning_count: usize,
    low_count: usize,
}

#[no_mangle]
pub extern "C" fn low_stock_alert(ptr: *const u8, len: usize) -> u64 {
    let input = unsafe { std::slice::from_raw_parts(ptr, len) };
    let args: LowStockArgs = match rmp_serde::from_slice(input) {
        Ok(a) => a,
        Err(_) => return encode_error("invalid msgpack input"),
    };

    let threshold = args.threshold.unwrap_or(10);
    let scanned = args.rows.len();

    let items: Vec<LowStockItem> = args.rows.iter()
        .filter(|r| {
            let available = r.quantity - r.reserved;
            available <= threshold
        })
        .map(|r| {
            let available = r.quantity - r.reserved;
            let severity = if available <= 0 { "critical" }
                else if available <= threshold / 3 { "warning" }
                else { "low" };

            LowStockItem {
                product_id: r.product_id.clone(),
                variant_id: r.variant_id.clone(),
                title: r.title.clone(),
                available,
                quantity: r.quantity,
                warehouse: r.warehouse.clone(),
                restock_eta: r.restock_eta.clone(),
                severity: severity.to_string(),
            }
        })
        .collect();

    let critical_count = items.iter().filter(|i| i.severity == "critical").count();
    let warning_count = items.iter().filter(|i| i.severity == "warning").count();
    let low_count = items.iter().filter(|i| i.severity == "low").count();

    encode_result(&LowStockResult {
        items,
        scanned,
        critical_count,
        warning_count,
        low_count,
    })
}

// ── Helpers ─────────────────────────────────────────────────────────

fn encode_result<T: Serialize>(val: &T) -> u64 {
    let bytes = rmp_serde::to_vec(val).unwrap_or_default();
    let len = bytes.len() as u64;
    let ptr = bytes.as_ptr() as u64;
    std::mem::forget(bytes);
    (ptr << 32) | len
}

fn encode_error(msg: &str) -> u64 {
    let err = serde_json::json!({ "error": msg });
    let bytes = rmp_serde::to_vec(&err).unwrap_or_default();
    let len = bytes.len() as u64;
    let ptr = bytes.as_ptr() as u64;
    std::mem::forget(bytes);
    (ptr << 32) | len
}
