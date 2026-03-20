# Shopify Agent

An AI-powered shopping assistant that connects to your Shopify store, reads live stock, answers customer questions, and helps them shop. Built with [minns](https://minns.ai) and a Rust WASM module for real-time inventory computation.

---

## Prerequisites

You need:

- **Node.js 18+** — check with `node --version`, install from [nodejs.org](https://nodejs.org)
- **A minns account** — sign up at [minns.ai](https://minns.ai) and grab your API key
- **An LLM API key** — either [OpenAI](https://platform.openai.com/api-keys) or [Anthropic](https://console.anthropic.com/settings/keys)

Optional:

- **A Shopify store** — the app ships with a built-in demo catalog (12 products) so you can try it without Shopify. Connect a real store when you're ready.
- **Rust** — only needed if you want to build the WASM module. Install from [rustup.rs](https://rustup.rs).

---

## Quick start (no Shopify, demo mode)

This gets you running in under 2 minutes with the built-in product catalog.

```bash
# 1. Clone and install
git clone <your-repo-url>
cd shopify-agent
npm install

# 2. Create your .env file
cp .env.example .env
```

Open `.env` and fill in two keys:

```env
MINNS_API_KEY=your-minns-key
OPENAI_API_KEY=sk-your-openai-key
```

```bash
# 3. Seed the demo products into minns
npm run seed

# 4. Start the app
npm run dev
```

Open **http://localhost:5174**. You'll see 12 demo products. Click "Ask AI" to chat.

---

## Connecting your Shopify store

### Step 1: Create a Shopify custom app

1. Log into your Shopify admin: `https://your-store.myshopify.com/admin`
2. Go to **Settings** (bottom-left) → **Apps and sales channels**
3. Click **Develop apps** (top-right)
4. If prompted, click **Allow custom app development**
5. Click **Create an app**
6. Name it something like "AI Shopping Agent"
7. Click **Create app**

### Step 2: Configure API permissions

1. In your new app, click **Configuration**
2. Under **Admin API integration**, click **Configure**
3. Enable these scopes:

| Scope | Why it's needed |
|-------|----------------|
| `read_products` | Fetch your product catalog (titles, descriptions, images, variants, prices) |
| `read_inventory` | Read stock levels per variant per location |
| `read_product_listings` | Access published product data |

4. Click **Save**

> You only need read permissions. This app never writes to your Shopify store.

### Step 3: Get your access token

You're still inside the app you just created in Shopify admin (`Settings → Apps and sales channels → Develop apps → your app name`).

1. Click the **API credentials** tab at the top of the app page
2. You'll see a section called **Admin API access token** with a button that says **Install app**
3. Click **Install app** — this activates the permissions you set in Step 2. A confirmation dialog pops up.
4. Click **Install**
5. The access token appears on the same page — **copy it immediately, Shopify only shows it once**. If you lose it, you'll need to uninstall and reinstall the app to get a new one.

It looks like: `shpat_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx`

### Step 4: Add your Shopify credentials to `.env`

```env
# Your existing keys
MINNS_API_KEY=your-minns-key
OPENAI_API_KEY=sk-your-openai-key

# Add these two lines
SHOPIFY_STORE_URL=https://your-store.myshopify.com
SHOPIFY_ACCESS_TOKEN=shpat_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

### Step 5: Seed your real products into minns

```bash
npm run seed
```

This pulls your entire product catalog from Shopify and:
- Creates a knowledge graph (products → categories → vendors → tags)
- Creates temporal tables for product metadata and inventory levels
- Ingests product descriptions so the AI can answer questions about them

You should see:

```
Loaded 47 products from Shopify API

1. Importing product graph...
   Nodes: 142, Edges: 210, Deduped: 38
...
Seed complete!
```

### Step 6: Start the app

```bash
npm run dev
```

Open **http://localhost:5174**. You'll see your real Shopify products with live stock levels.

### Keeping products in sync

Every time you add, update, or remove products in Shopify, re-run the seed:

```bash
npm run seed
```

The seed script is safe to re-run — it upserts into minns, so existing data is updated, not duplicated.

---

## What each env var does

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `MINNS_API_KEY` | Yes | — | Your minns.ai API key |
| `OPENAI_API_KEY` | Pick one | — | OpenAI key for the chat assistant LLM |
| `ANTHROPIC_API_KEY` | Pick one | — | Anthropic key (alternative to OpenAI) |
| `SHOPIFY_STORE_URL` | No | — | Your store URL, e.g. `https://my-store.myshopify.com`. Leave empty for demo mode. |
| `SHOPIFY_ACCESS_TOKEN` | No | — | The `shpat_` token from Step 3. Leave empty for demo mode. |
| `SHOPIFY_PORT` | No | `3002` | Server port |
| `SHOPIFY_API_KEY` | No | — | Set a secret string to require API key auth on all endpoints. Leave empty for open dev mode. |
| `LLM_PROVIDER` | No | `openai` | `openai` or `anthropic` |
| `AGENT_ID` | No | `2001` | minns agent ID |
| `SESSION_ID` | No | `1` | minns session ID |

---

## Commands

| Command | What it does |
|---------|-------------|
| `npm install` | Install all dependencies |
| `npm run dev` | Start server (port 3002) + client (port 5174) with hot reload |
| `npm run seed` | Pull products from Shopify (or demo catalog) and load into minns |
| `npm run build` | Build the client for production (outputs to `client/dist/`) |
| `npm run build:wasm` | Compile the Rust WASM module (requires Rust) |
| `npm run dev:server` | Start only the server |
| `npm run dev:client` | Start only the client |

---

## Optional: WASM module

The WASM module adds server-side stock computation that runs inside minns — availability checks, product recommendation scoring, and low-stock alerts. The app works fine without it (falls back to direct temporal table queries), but WASM gives you sub-millisecond latency for these operations.

```bash
# Install the Rust WASM target (one-time)
rustup target add wasm32-unknown-unknown

# Build the module
npm run build:wasm

# Upload it to minns (re-run seed)
npm run seed
```

---

## Deploying to production

1. **Set `SHOPIFY_API_KEY`** in `.env` to a strong secret — all endpoints (except `/health`) will require it via `x-api-key` header

2. **Build the client:**
   ```bash
   npm run build
   ```

3. **Serve `client/dist/`** with nginx, Vercel, Cloudflare Pages, or any static host. Proxy `/api/*` to the Express server.

4. **Run the server:**
   ```bash
   npm start -w server
   ```

---

## Project structure

```
shopify-agent/
├── .env.example              # Copy this to .env and fill in your keys
├── package.json              # Workspace root
│
├── wasm/                     # Rust WASM module (optional)
│   ├── Cargo.toml
│   ├── build.sh
│   └── src/lib.rs            # check_stock, recommend, low_stock_alert
│
├── server/                   # Express API
│   └── src/
│       ├── index.ts          # Entry point
│       ├── config.ts         # Reads .env
│       ├── seed.ts           # Pulls from Shopify → loads into minns
│       ├── data/catalog.ts   # Built-in demo products (used when no Shopify)
│       ├── routes/
│       │   ├── products.ts   # Product + stock endpoints
│       │   ├── chat.ts       # AI assistant endpoint
│       │   └── health.ts     # Health check
│       ├── services/
│       │   ├── shopify.ts    # Shopify Admin API client + product source interface
│       │   ├── wasm.ts       # WASM module caller
│       │   └── sessions.ts   # Chat session persistence
│       ├── middleware/
│       │   ├── auth.ts       # API key auth
│       │   └── rateLimit.ts  # Rate limiting
│       └── utils/
│           └── sanitize.ts   # Input sanitization
│
└── client/                   # React storefront
    └── src/
        ├── App.tsx
        ├── api/client.ts     # API client
        ├── context/
        │   └── CartContext.tsx
        └── components/
            ├── ShopHeader.tsx
            ├── ProductGrid.tsx
            ├── ProductCard.tsx
            ├── ProductModal.tsx
            ├── ChatAssistant.tsx
            ├── CartDrawer.tsx
            ├── StockBadge.tsx
            ├── CategoryBar.tsx
            └── ErrorBoundary.tsx
```

---

## Troubleshooting

**"Shopify API 401"** — Your access token is wrong or expired. Go to your Shopify app settings and regenerate it.

**"Shopify API 403"** — Your app doesn't have the right scopes. Go to Configuration → Admin API → make sure `read_products` and `read_inventory` are enabled, then reinstall the app.

**Products show but stock is always 0** — Shopify needs inventory tracking enabled on your products. In Shopify admin, go to a product → Variants → check "Track quantity".

**"No LLM API key configured"** — Add `OPENAI_API_KEY` or `ANTHROPIC_API_KEY` to your `.env`.

**Seed says "table already exists"** — Normal. The seed is safe to re-run.

**Chat gives generic responses** — Run `npm run seed` first so the AI has product knowledge.

**Port conflict** — Change `SHOPIFY_PORT` in `.env`, or: `lsof -ti:3002 | xargs kill`

---

## License

MIT
