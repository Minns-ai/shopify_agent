#!/usr/bin/env bash
set -euo pipefail

# Build the WASM module for minns
# Requires: rustup target add wasm32-unknown-unknown

echo "Building shopify-stock-agent WASM module..."
cargo build --target wasm32-unknown-unknown --release

WASM_PATH="target/wasm32-unknown-unknown/release/shopify_stock_agent.wasm"

if [ -f "$WASM_PATH" ]; then
  SIZE=$(wc -c < "$WASM_PATH" | tr -d ' ')
  echo "Built: $WASM_PATH ($SIZE bytes)"

  # Base64-encode for upload via minns SDK
  BASE64_PATH="target/shopify_stock_agent.wasm.b64"
  base64 < "$WASM_PATH" > "$BASE64_PATH"
  echo "Base64: $BASE64_PATH"
else
  echo "ERROR: WASM file not found at $WASM_PATH"
  exit 1
fi
