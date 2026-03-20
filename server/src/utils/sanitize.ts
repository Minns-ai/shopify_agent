/**
 * Input sanitization for MinnsQL queries.
 *
 * The executeQuery() API only accepts raw query strings — no parameterized
 * queries. All user-supplied values MUST be sanitized before interpolation.
 */

/** Allowed product ID format: SP-001, SP-001-S, SP-001-BLK, etc. */
const PRODUCT_ID_RE = /^SP-\d{3}(-[A-Za-z0-9]+)?$/;

/** Allowed variant ID format: SP-001-S, SP-001-30, etc. */
const VARIANT_ID_RE = /^SP-\d{3}-[A-Za-z0-9]+$/;

/**
 * Validate and sanitize a product ID for use in MinnsQL queries.
 * Throws if the ID doesn't match the expected format.
 */
export function sanitizeProductId(id: string): string {
  const trimmed = id.trim();
  if (!PRODUCT_ID_RE.test(trimmed)) {
    throw new Error(`Invalid product ID format: ${trimmed.slice(0, 20)}`);
  }
  return trimmed;
}

/**
 * Validate and sanitize a variant ID for use in MinnsQL queries.
 */
export function sanitizeVariantId(id: string): string {
  const trimmed = id.trim();
  if (!VARIANT_ID_RE.test(trimmed)) {
    throw new Error(`Invalid variant ID format: ${trimmed.slice(0, 20)}`);
  }
  return trimmed;
}

/**
 * Escape a string value for safe interpolation into MinnsQL double-quoted strings.
 * Escapes backslashes and double-quote characters.
 */
export function escapeMinnsQL(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}
