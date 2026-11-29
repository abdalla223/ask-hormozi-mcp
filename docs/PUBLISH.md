# Publish Ask Hormozi to the public directories

The server is already public on the internet - anyone with the URL can connect.
"Public listing" means people find it inside the Claude and ChatGPT plugin
directories. Both need a manual submission by you (the accounts are yours),
but every asset is ready in this repo.

## What is already done

- [x] Live public HTTPS endpoint: `https://ask-hormozi-api.stampedehosting.workers.dev/mcp`
- [x] No auth required (public read-only data)
- [x] Every tool has `title` + `readOnlyHint` (Claude requirement)
- [x] Privacy policy: `/privacy` · Terms: `/terms`
- [x] Icon: `assets/icon.png`
- [x] Docs URL: this repo (public)
- [x] ChatGPT plugin package: `dist/ask-hormozi-plugin.zip` (rebuild: `cd plugin && zip -qr ../dist/ask-hormozi-plugin.zip .`)

## Claude Connectors Directory (~10 min of clicking)

1. Go to **claude.ai/directory/manage** (needs a paid Claude plan on your account).
2. Choose **MCP connector**, start a new submission.
3. Fill it in:
   - Name: `Ask Hormozi`
   - URL: `https://ask-hormozi-api.stampedehosting.workers.dev/mcp`
   - Auth: none
   - Icon: `assets/icon.png`
   - Docs URL: `https://github.com/abdalla223/ask-hormozi-mcp`
   - Privacy URL: `https://ask-hormozi-api.stampedehosting.workers.dev/privacy`
   - Support: your email
4. Test & launch step: add it as a custom connector in Claude first, call each
   tool from a chat, tick the confirmation box.
5. Submit. Anthropic reviews before it lists.

## ChatGPT plugin directory (~15 min)

1. Verify your developer identity at **platform.openai.com** → organization
   settings (individual or business verification). The name you verify is
   the name shown in the directory.
2. Open **ChatGPT → Plugins → Upload new or existing plugin** (the plugin
   submission portal), pick your verified identity.
3. Upload **`dist/ask-hormozi-plugin.zip`**.
4. Fix anything the automated scan flags, then **Submit for review**.
   The form may ask for test prompts - use the three in `plugin.json`
   (`defaultPrompt`) and paste what the server returns.
5. After approval you choose when to publish.

Notes:
- `plugin/mcp.json` already declares the remote URL + `auth: none`.
- Packages with `apps`/`.app.json` or hooks can't be submitted - ours has neither.
- Once published, MCP server updates flow automatically; metadata/skill
  changes need a new ZIP.
- Screenshots are optional. Easiest way to get real ones: connect the plugin,
  ask it a question in ChatGPT, screenshot the cited-video answer, re-zip.

## Keeping it "unofficial"

Both listings say unofficial + not affiliated, on purpose. Do not name the
plugin "Alex Hormozi" alone or imply endorsement - that is the fastest way to
get a listing pulled.
