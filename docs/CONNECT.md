# Connect Ask Hormozi

The server is one URL: **`https://ask-hormozi-api.stampedehosting.workers.dev/mcp`**

## Claude (claude.ai + desktop + mobile)

1. Open Claude → **Settings** → **Connectors**.
2. Click **Add custom connector** (or the **+**).
3. Name: `Ask Hormozi`. URL: the MCP URL above.
4. No auth needed — it's a public read-only server. Confirm.
5. In a chat, enable the connector and ask anything: "my churn is 8%, what do I do?"

Claude reads the server's instructions, so it answers **as Alex** automatically
— first person, blunt, with cited timestamped video links. For a guaranteed
deep pull you can also say "search your Hormozi transcripts first".

## ChatGPT

1. Open ChatGPT on the web → **Plugins** → **+** → **Add custom MCP server**.
2. Name: `Ask Hormozi`. Server URL: the MCP URL above.
3. Authentication: **No authentication**. Accept the risk prompt → **Create as a plugin**.
4. Install it, then start a chat and ask a business question.

Notes:
- Pro plans get read/fetch MCP tools — everything this server exposes is
  read-only, so it works fully on Pro.
- Free/Go/Plus accounts may not see custom MCP servers; that's OpenAI's gate,
  not ours.
- There is also a plain REST API (`POST /api/ask`, see `/openapi.json`) for
  anything else you want to wire it into.

## Optional: slash-style use

Ask the model to use the `hormozi_coach` prompt (MCP clients that surface
prompts, like Claude, will offer it) — it injects the coaching-mode instruction
and your question in one move.

## Public listing (when you want everyone to find it)

**Claude Connectors Directory** — submit at `claude.ai/directory/manage`:
- Category: business/productivity MCP connector, remote HTTPS URL above
- Every tool already has a `title` + `readOnlyHint` (required)
- Needs: icon (`assets/icon.png`), privacy URL (`/privacy`), docs URL
  (this repo or `/`), support contact, a tested-in-Claude confirmation
- Any paid Claude plan account can submit; Anthropic reviews before listing

**ChatGPT** — plugins built from custom MCP servers are shareable inside a
workspace; a public listing goes through OpenAI's app/plugin review.

## Name / positioning for listing

It is labeled **unofficial** everywhere. Keep it that way: "Ask Hormozi —
unofficial business advisor trained on his public content" is honest and
keeps you clear of likeness complaints. Every answer cites the real videos,
which is also the strongest proof it works.
