# Paddle MCP Setup for VS Code

## Overview

This project includes a complete Paddle Billing integration with:
- **Worker API** (`worker/src/routes/paddle.ts`) - Handles checkout, webhooks, subscriptions
- **Paddle MCP Server** - AI-powered Paddle management via Model Context Protocol
- **VS Code Integration** - Debug configurations and MCP server connections

---

## Quick Start

### 1. Get Paddle Sandbox Credentials

1. Go to [Paddle Sandbox Dashboard](https://sandbox-vendors.paddle.com/)
2. Create account → **Developer Tools** → **Authentication** → Create API Key
3. Copy your **API Key** (starts with `pdl_sdbx_`)
4. Go to **Client-side tokens** → Create token (starts with `test_`)
5. Go to **Catalog** → **Prices** → Create Pro price → Copy **Price ID** (starts with `pri_`)
6. Go to **Developer Tools** → **Notifications** → Create webhook → Copy **Secret** (starts with `pdl_ntfset_`)

### 2. Configure Environment

Edit `worker/.dev.vars` with your credentials:

```bash
# Required Paddle variables
PADDLE_API_KEY=pdl_sdbx_your_actual_key
PADDLE_ENVIRONMENT=sandbox
PADDLE_BILLING_ENABLED=true
PADDLE_CLIENT_TOKEN=test_your_actual_token
PADDLE_PRO_PRICE_ID=pri_your_actual_price_id
PADDLE_WEBHOOK_SECRET=pdl_ntfset_your_actual_secret
```

### 3. Start Development

```bash
# Terminal 1: Start Worker (API on port 8787)
cd worker && npm run dev

# Terminal 2: Start Next.js (Frontend on port 3000)
npm run dev

# Terminal 3: Expose webhook for Paddle (optional)
ngrok http 8787
# Add https://your-ngrok-url.ngrok-free.app/webhook/paddle to Paddle webhooks
```

### 4. Run Tests

```bash
cd worker && npm run test:paddle
```

---

## VS Code MCP Configuration

### Option A: Remote Hosted MCP (Recommended by Paddle)

No installation needed. Uses Paddle's hosted MCP servers.

**File:** `.vscode/mcp.json`
```json
{
  "servers": {
    "paddle-sandbox": {
      "type": "remote",
      "url": "https://sandbox-mcp.paddle.com/mcp",
      "headers": {
        "Authorization": "Bearer ${env:PADDLE_API_KEY}"
      }
    },
    "paddle-live": {
      "type": "remote",
      "url": "https://mcp.paddle.com/mcp",
      "headers": {
        "Authorization": "Bearer ${env:PADDLE_API_KEY}"
      }
    }
  }
}
```

**Set the API key in your shell:**
```bash
export PADDLE_API_KEY=pdl_sdbx_your_key
code .
```

### Option B: Local npx MCP (Deprecated but Functional)

**File:** `.vscode/mcp.json.local`
```json
{
  "servers": {
    "paddle-sandbox": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@paddle/paddle-mcp", "--environment=sandbox", "--tools=non-destructive"],
      "env": { "PADDLE_API_KEY": "${env:PADDLE_API_KEY}" }
    },
    "paddle-live": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@paddle/paddle-mcp", "--environment=production", "--tools=non-destructive"],
      "env": { "PADDLE_API_KEY": "${env:PADDLE_API_KEY}" }
    }
  }
}
```

**To use local version:**
```bash
cp .vscode/mcp.json.local .vscode/mcp.json
export PADDLE_API_KEY=pdl_sdbx_your_key
code .
```

---

## Available MCP Tools

The Paddle MCP server provides 50+ tools across these categories:

| Category | Tools |
|----------|-------|
| **Products** | `list_products`, `create_product`, `get_product`, `update_product` |
| **Prices** | `list_prices`, `create_price`, `get_price`, `update_price`, `preview_prices` |
| **Customers** | `list_customers`, `create_customer`, `get_customer`, `update_customer` |
| **Transactions** | `list_transactions`, `create_transaction`, `get_transaction`, `get_transaction_invoice` |
| **Subscriptions** | `list_subscriptions`, `get_subscription`, `update_subscription`, `cancel_subscription`, `pause_subscription` |
| **Discounts** | `list_discounts`, `create_discount`, `get_discount`, `update_discount` |
| **Reports** | `list_reports`, `create_report`, `get_report`, `get_report_csv` |
| **Webhooks/Events** | `list_events`, `list_notifications`, `replay_notification` |
| **Simulations** | `list_simulations`, `create_simulation`, `get_simulation` |

### Tool Filtering

Control which tools are available:
- `all` - All tools (read + write)
- `read-only` - Only read operations
- `non-destructive` - Read + safe writes (default)
- Comma-separated list: `list_products,get_product,create_product`

---

## VS Code Debug Configurations

**File:** `.vscode/launch.json`

| Configuration | Purpose |
|---------------|---------|
| `Worker: Dev (wrangler)` | Start worker with local bindings |
| `Next.js: Dev` | Start Next.js frontend |
| `Full Stack: Dev` | Start both (compound) |
| `Worker: Test Paddle` | Run Paddle integration tests |

---

## Testing the Integration

### 1. Verify Worker Health
```bash
curl http://localhost:8787/health
```

### 2. Check Paddle Config (requires auth)
```bash
curl -H "Authorization: Bearer <clerk_token>" http://localhost:8787/api/billing/config
```

### 3. Test Checkout Flow
```bash
curl -X POST http://localhost:8787/api/billing/checkout \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <clerk_token>" \
  -d '{"plan":"pro","requestId":"025b7b2c-00a5-4c7f-9f04-629eae88557c"}'
```

### 4. Use MCP in VS Code
1. Open VS Code in this folder
2. Press `Ctrl+Shift+P` → "MCP: List Servers"
3. Select `paddle-sandbox`
4. Ask Copilot/Claude: *"List my Paddle products"* or *"Create a new Pro price for $29/month"*

---

## Project Structure

```
stone_weave/
├── .vscode/
│   ├── launch.json          # Debug configurations
│   ├── mcp.json             # Remote MCP config (active)
│   └── mcp.json.local       # Local npx MCP config
├── worker/
│   ├── .dev.vars            # Local secrets (gitignored)
│   ├── .dev.vars.example    # Template
│   ├── src/
│   │   ├── routes/paddle.ts # Billing + webhook routes
│   │   └── services/paddle.ts # Paddle API client
│   └── test-paddle.ts       # Integration tests
└── PADDLE_MCP_SETUP.md      # This file
```

---

## Production Deployment

1. **Set secrets in Cloudflare:**
```bash
cd worker
wrangler secret put PADDLE_API_KEY
wrangler secret put PADDLE_CLIENT_TOKEN
wrangler secret put PADDLE_PRO_PRICE_ID
wrangler secret put PADDLE_WEBHOOK_SECRET
```

2. **Update wrangler.jsonc vars:**
```json
{
  "vars": {
    "PADDLE_ENVIRONMENT": "live",
    "PADDLE_BILLING_ENABLED": "true"
  }
}
```

3. **Deploy:**
```bash
npm run deploy:worker
```

4. **Configure Live Webhook:**
Add `https://your-worker.your-subdomain.workers.dev/webhook/paddle` to Paddle Live dashboard.

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| MCP server not connecting | Check `PADDLE_API_KEY` env var is set |
| Webhook signature verification fails | Ensure `PADDLE_WEBHOOK_SECRET` matches Paddle dashboard |
| "Billing disabled" error | Set `PADDLE_BILLING_ENABLED=true` |
| Price ID invalid | Verify price exists in correct environment (sandbox vs live) |
| ngrok webhook not received | Check ngrok is running on port 8787 and URL is in Paddle webhooks |

---

## Resources

- [Paddle MCP Documentation](https://developer.paddle.com/sdks/ai/paddle-mcp)
- [Paddle API Reference](https://developer.paddle.com/api-reference/overview)
- [Paddle Sandbox Dashboard](https://sandbox-vendors.paddle.com/)
- [MCP Protocol Spec](https://modelcontextprotocol.io/)
- [VS Code MCP Extension](https://marketplace.visualstudio.com/items?itemName=modelcontextprotocol.mcp)