# Ask Hormozi — MCP server + API

An unofficial Alex Hormozi advisor you can plug into Claude or ChatGPT.
Ask it any business question — offers, pricing, closing, lead gen, retention,
ads, scaling — and it answers as Alex, grounded in what he actually said:

- **9,271 timestamped passages** from 2,039 MoreMozi videos, each with a
  clickable YouTube timestamp link
- **12 $100M Playbooks** (Pricing, Closing, Hooks, Lead Nurture, Retention,
  LTV, Price Raise, Proof Checklist, Fast Cash, GOATed Ads, Branding,
  Marketing Machine)
- **The Acquisition Scaling Course** (13 lessons, stages Improvise → Capitalize),
  copywriting frameworks, and prompt templates

Unofficial. Not affiliated with or endorsed by Alex Hormozi, Acquisition.com,
or MoreMozi. Transcript text comes from public YouTube captions, redistributed
with permission (see the source corpus's NOTICE).

## Stack

- Cloudflare Worker (`src/index.js`) — stateless JSON-RPC over HTTP
- Cloudflare D1 with FTS5 — same BM25-style ranking as the local `qmd` setup
- One endpoint serves Claude connectors, ChatGPT plugins, and plain REST clients

## Endpoints

| Route | What it does |
|---|---|
| `POST /mcp` | MCP server (tools, prompts, resources, persona instructions) |
| `POST /api/ask` | `{ "question": "...", "limit": 8 }` → passages + doc matches |
| `GET /api/playbooks` | List every reference doc with its slug |
| `GET /api/doc?slug=playbook/pricing` | Full text of one doc |
| `GET /openapi.json` | OpenAPI spec for GPT Actions / other clients |
| `GET /privacy`, `/terms` | Listing requirement pages |
| `GET /health` | Liveness |

## Connect it

See [docs/CONNECT.md](docs/CONNECT.md) — paste-ready steps for Claude
(custom connector) and ChatGPT (plugin via custom MCP server).

To list it publicly in the Claude and ChatGPT directories, see
[docs/PUBLISH.md](docs/PUBLISH.md). The submission package for ChatGPT is
`dist/ask-hormozi-plugin.zip` (source in `plugin/`).

## Develop

```bash
npm install
# Corpus lives in the sibling repo (hormozi-claude-code-brain).
python3 scripts/build_seed.py   # writes seed/*.sql
bash scripts/load_d1.sh         # remote; --local for dev
npx wrangler dev                # local dev server
npx wrangler deploy             # ship it
node scripts/make_icon.js       # regenerates assets/icon.png
```

D1 auth note: the account API token may lack D1 scope — use the global key
pair (`CLOUDFLARE_API_KEY` + `CLOUDFLARE_EMAIL`) for `d1 create`/`execute`.
