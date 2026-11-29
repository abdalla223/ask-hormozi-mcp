# Publish Ask Hormozi - step by step

The server is already public. These steps list it inside the Claude and
ChatGPT directories so strangers find it. Both submissions are made by you
(they sit under your accounts). Every value to paste is below.

## Values used by both listings

| Field | Value |
|---|---|
| Name | `Ask Hormozi` |
| MCP URL | `https://ask-hormozi-api.stampedehosting.workers.dev/mcp` |
| Auth | No authentication |
| Icon / logo | `assets/icon.png` (Alex's photo, 512px) |
| Docs / website | `https://github.com/abdalla223/ask-hormozi-mcp` |
| Privacy policy | `https://ask-hormozi-api.stampedehosting.workers.dev/privacy` |
| Terms | `https://ask-hormozi-api.stampedehosting.workers.dev/terms` |
| Support email | `abdalllla00@gmail.com` |
| Category | `Productivity` |

**Short description (subtitle):**
> Business coaching grounded in Alex Hormozi's real videos

**Long description (details page):**
> Ask any business question - offers, pricing, closing, lead gen, retention,
> ads, scaling - and get an answer in Alex Hormozi's blunt operator voice.
> Every answer is grounded in 9,271 timestamped passages from 2,039 real
> videos and the $100M playbooks, with clickable YouTube citations.
> Unofficial; not affiliated with Alex Hormozi or Acquisition.com.

**Test prompts (if the form asks for examples):**
1. How do I make my offer impossible to refuse?
2. My churn is 8%. What do I fix first?
3. Help me raise prices without losing customers.

## Claude Connectors Directory

Needs: any paid Claude plan on your account. ~10 minutes.

1. Go to `claude.ai/directory/manage` and start a new submission.
   Choose **MCP connector**.
2. Fill the fields from the table above.
3. Upload `assets/icon.png` for the icon.
4. When it asks you to confirm it works: in Claude, go to
   Settings > Connectors > Add custom connector, paste the MCP URL, then
   in a chat say "search your Hormozi transcripts for pricing advice".
   Tick the confirmation box.
5. Submit. Anthropic reviews before it lists.

## ChatGPT plugin directory

Needs: verified identity at platform.openai.com (free to verify), and a
Pro+ account to test the plugin yourself. ~15 minutes.

1. Platform dashboard (`platform.openai.com`) > organization settings >
   complete **individual or business verification**. The name you verify is
   the publisher name shown in the directory.
2. Open the plugin submission portal (ChatGPT > Plugins > **Upload new or
   existing plugin**).
3. Pick your verified developer identity.
4. Upload `dist/ask-hormozi-plugin.zip` from this repo
   (also attached to the `v1.0.0` GitHub release).
   The ZIP already contains: `plugin.json` (name, descriptions, icon,
   test prompts), `mcp.json` (server URL + no-auth), the coach skill, and
   the Alex photo icon.
5. Fix anything the automated scan flags.
6. Fill remaining form fields from the table above, then
   **Submit for review**. You choose when to publish after approval.

After publication, MCP server changes flow automatically. Changes to the
metadata or skill need a new ZIP (`cd plugin && zip -qr ../dist/ask-hormozi-plugin.zip .`).

## One honest caution

The icon is Alex's real photo. Some directories reject listings that look
official or endorsed. The `unofficial` labeling everywhere is what keeps it
safe. If a reviewer rejects it on likeness grounds, swap the icon back to
the generated "H" mark (in git history: `git show HEAD~3:assets/icon.png`)
and resubmit.
