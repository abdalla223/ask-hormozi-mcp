// Ask Hormozi — MCP server + REST API on Cloudflare Workers.
// One endpoint (/mcp) serves Claude connectors and ChatGPT plugins.
// /api/* serves GPT Actions and plain HTTP clients.

import { INSTRUCTIONS, PERSONA, COACH_PROMPT, SERVER_NAME, SERVER_TITLE, SERVER_VERSION } from "./persona.js";
import { searchSegments, searchDocs, readDoc, listDocs } from "./search.js";

const SUPPORTED_PROTOCOLS = new Set([
  "2024-11-05",
  "2025-03-26",
  "2025-06-18",
  "2025-11-25",
]);
const DEFAULT_PROTOCOL = "2025-06-18";

const TOOLS = [
  {
    name: "search_hormozi_transcripts",
    title: "Search Alex Hormozi's videos",
    description:
      "Search 9,330 timestamped passages from 2,039 real Alex Hormozi videos. " +
      "ALWAYS call this before answering a business question — it returns what " +
      "Alex actually said, with timestamped YouTube links to cite. Answer as " +
      "Alex in first person, blunt operator voice, and include the citation links.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "The user's question or topic, in plain language.",
        },
        limit: {
          type: "integer",
          description: "Max passages to return (1-15).",
          default: 8,
          minimum: 1,
          maximum: 15,
        },
      },
      required: ["query"],
      additionalProperties: false,
    },
    annotations: {
      title: "Search Alex Hormozi's videos",
      readOnlyHint: true,
      destructiveHint: false,
      openWorldHint: false,
    },
  },
  {
    name: "list_playbooks",
    title: "List $100M playbooks & course docs",
    description:
      "List the reference library: 12 $100M Playbooks (Pricing, Closing, " +
      "Hooks, Lead Nurture, Retention, Lifetime Value, Price Raise, Proof " +
      "Checklist, Fast Cash, GOATed Ads, Branding, Marketing Machine), the " +
      "Acquisition Scaling Course lessons by revenue stage, copywriting " +
      "frameworks, and prompt templates. Returns slugs for read_playbook.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: {
      title: "List $100M playbooks & course docs",
      readOnlyHint: true,
      destructiveHint: false,
      openWorldHint: false,
    },
  },
  {
    name: "read_playbook",
    title: "Read a playbook or course doc",
    description:
      "Read the full text of one reference doc by slug (get slugs from " +
      "list_playbooks). Use for offers, pricing, closing, lead gen, retention, " +
      "LTV, price raises, branding, hooks, ads, and scaling-stage questions.",
    inputSchema: {
      type: "object",
      properties: {
        slug: {
          type: "string",
          description: "Doc slug from list_playbooks, e.g. playbook/pricing.",
        },
      },
      required: ["slug"],
      additionalProperties: false,
    },
    annotations: {
      title: "Read a playbook or course doc",
      readOnlyHint: true,
      destructiveHint: false,
      openWorldHint: false,
    },
  },
];

const PROMPTS = [
  {
    name: "hormozi_coach",
    title: "Coach me like Hormozi",
    description:
      "Puts the session into Alex Hormozi coaching mode: grounded answers in " +
      "first person with cited video timestamps.",
    arguments: [
      {
        name: "question",
        description: "Your business question for Alex.",
        required: false,
      },
    ],
  },
];

const PRIVACY_HTML = `<!doctype html><html><head><meta charset="utf-8"><title>Ask Hormozi - Privacy</title>
<style>body{font-family:-apple-system,system-ui,sans-serif;max-width:640px;margin:48px auto;padding:0 20px;line-height:1.6;color:#222}</style></head>
<body><h1>Privacy Policy - Ask Hormozi</h1>
<p><b>Effective:</b> 2026-11-29</p>
<p>Ask Hormozi is an unofficial, independent MCP server and API that answers business questions using Alex Hormozi's public content. It is not affiliated with or endorsed by Alex Hormozi, Acquisition.com, or MoreMozi.</p>
<h2>What we collect</h2>
<ul><li>The questions you send to the API, used only to run the search and return sources.</li>
<li>Standard request metadata (IP address, user agent) in transient server logs for abuse protection.</li></ul>
<h2>What we do not do</h2>
<ul><li>No accounts, no tracking cookies, no analytics pixels.</li>
<li>We do not sell or share your questions with third parties.</li>
<li>We do not store conversation history between requests.</li></ul>
<h2>Content</h2>
<p>Transcript passages come from public YouTube videos and are served with timestamped links to the source video. Video content remains the property of its rights holder.</p>
<h2>Contact</h2>
<p>Questions or removal requests: open an issue on the project repository, or email the maintainer listed there.</p>
</body></html>`;

const TERMS_HTML = `<!doctype html><html><head><meta charset="utf-8"><title>Ask Hormozi - Terms</title>
<style>body{font-family:-apple-system,system-ui,sans-serif;max-width:640px;margin:48px auto;padding:0 20px;line-height:1.6;color:#222}</style></head>
<body><h1>Terms of Use - Ask Hormozi</h1>
<p><b>Effective:</b> 2026-11-29</p>
<ul>
<li>Unofficial product. Not affiliated with or endorsed by Alex Hormozi, Acquisition.com, or MoreMozi.</li>
<li>Answers are AI-generated coaching grounded in public video transcripts. They are not business, legal, or financial advice, and they are not statements by Alex Hormozi.</li>
<li>Do not abuse the API (scraping, denial of service, reselling access). We may rate-limit or block abusive traffic.</li>
<li>The service is provided as-is, with no uptime or accuracy guarantee.</li>
</ul></body></html>`;

const OPENAPI_SPEC = {
  openapi: "3.1.0",
  info: {
    title: "Ask Hormozi API",
    version: "1.0.0",
    description:
      "Search Alex Hormozi's real video transcripts and $100M playbooks, then " +
      "answer as Alex in first person with cited timestamped YouTube links. " +
      "Unofficial - not affiliated with Alex Hormozi.",
  },
  servers: [{ url: "https://ask-hormozi-api.stampedehosting.workers.dev" }],
  paths: {
    "/api/ask": {
      post: {
        operationId: "askHormozi",
        summary: "Search Alex's real advice for a question",
        description:
          "Returns timestamped transcript passages plus matching playbook docs. " +
          "Use the passages to answer as Alex Hormozi in first person and cite " +
          "the citation_url links.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  question: { type: "string" },
                  limit: { type: "integer", default: 8, minimum: 1, maximum: 15 },
                },
                required: ["question"],
              },
            },
          },
        },
        responses: { "200": { description: "Passages and doc matches" } },
      },
    },
    "/api/playbooks": {
      get: {
        operationId: "listPlaybooks",
        summary: "List playbooks and course docs",
        responses: { "200": { description: "Doc list with slugs" } },
      },
    },
    "/api/doc": {
      get: {
        operationId: "readDoc",
        summary: "Read one doc by slug",
        parameters: [
          {
            name: "slug",
            in: "query",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { "200": { description: "Doc title, kind, and full body" } },
      },
    },
  },
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") return cors(new Response(null, { status: 204 }));

    let res;
    switch (url.pathname) {
      case "/mcp":
        res = await handleMcp(request, env);
        break;
      case "/api/ask":
        res = await handleApiAsk(request, env);
        break;
      case "/api/playbooks":
        res = json({ docs: await listDocs(env.DB) });
        break;
      case "/api/doc": {
        const doc = await readDoc(env.DB, url.searchParams.get("slug") || "");
        res = doc ? json(doc) : json({ error: "doc not found" }, 404);
        break;
      }
      case "/openapi.json":
        res = json(OPENAPI_SPEC);
        break;
      case "/privacy":
        res = html(PRIVACY_HTML);
        break;
      case "/terms":
        res = html(TERMS_HTML);
        break;
      case "/health":
        res = json({ ok: true });
        break;
      case "/":
        res = json({
          name: SERVER_TITLE,
          server: SERVER_NAME,
          version: SERVER_VERSION,
          unofficial: true,
          description:
            "Talk to Alex Hormozi - grounded in 9,330 timestamped passages " +
            "from 2,039 videos plus the $100M playbooks.",
          connect: {
            mcp: `${url.origin}/mcp`,
            claude: "Settings > Connectors > Add custom connector > paste the MCP URL",
            chatgpt: "Plugins > + > Add custom MCP server > paste the MCP URL",
          },
          api: {
            ask: `POST ${url.origin}/api/ask  {"question": "..."}`,
            playbooks: `GET ${url.origin}/api/playbooks`,
            doc: `GET ${url.origin}/api/doc?slug=playbook/pricing`,
            openapi: `GET ${url.origin}/openapi.json`,
          },
          legal: { privacy: `${url.origin}/privacy`, terms: `${url.origin}/terms` },
        });
        break;
      default:
        res = json({ error: "not found" }, 404);
    }
    return cors(res);
  },
};

/* ---------------- MCP (JSON-RPC over streamable HTTP) ---------------- */

async function handleMcp(request, env) {
  if (request.method === "GET") {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: { Allow: "POST, DELETE" },
    });
  }
  if (request.method === "DELETE") return new Response(null, { status: 200 });
  if (request.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400);
  }

  const messages = Array.isArray(payload) ? payload : [payload];
  const responses = [];
  for (const msg of messages) {
    const out = await dispatchRpc(msg, env);
    if (out !== undefined) responses.push(out);
  }
  if (!responses.length) return new Response(null, { status: 202 });
  return json(Array.isArray(payload) ? responses : responses[0]);
}

async function dispatchRpc(msg, env) {
  if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return msg && "id" in (msg || {})
      ? { jsonrpc: "2.0", id: msg.id ?? null, error: { code: -32600, message: "Invalid Request" } }
      : undefined;
  }
  const { id, method, params = {} } = msg;
  const isNotification = id === undefined || id === null;

  try {
    switch (method) {
      case "initialize":
        return ok(id, {
          protocolVersion: SUPPORTED_PROTOCOLS.has(params.protocolVersion)
            ? params.protocolVersion
            : DEFAULT_PROTOCOL,
          capabilities: {
            tools: { listChanged: false },
            prompts: { listChanged: false },
            resources: { subscribe: false, listChanged: false },
          },
          serverInfo: { name: SERVER_NAME, title: SERVER_TITLE, version: SERVER_VERSION },
          instructions: INSTRUCTIONS,
        });
      case "ping":
        return ok(id, {});
      case "tools/list":
        return ok(id, { tools: TOOLS });
      case "tools/call":
        return ok(id, await callTool(env, params));
      case "prompts/list":
        return ok(id, { prompts: PROMPTS });
      case "prompts/get":
        return ok(id, getPrompt(params));
      case "resources/list":
        return ok(id, { resources: await listResources(env) });
      case "resources/templates/list":
        return ok(id, { resourceTemplates: [] });
      case "resources/read":
        return ok(id, await readResource(env, params));
      default:
        if (method.startsWith("notifications/")) return undefined;
        if (isNotification) return undefined;
        return rpcError(id, -32601, `Method not found: ${method}`);
    }
  } catch (err) {
    if (isNotification) return undefined;
    return rpcError(id, -32603, err instanceof Error ? err.message : "Internal error");
  }
}

function ok(id, result) {
  return { jsonrpc: "2.0", id: id ?? null, result };
}
function rpcError(id, code, message) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}
function toolResult(payload) {
  return {
    content: [{ type: "text", text: JSON.stringify(payload) }],
    structuredContent: payload,
  };
}
function toolError(message) {
  return { content: [{ type: "text", text: `Error: ${message}` }], isError: true };
}

async function callTool(env, params) {
  const { name, arguments: args = {} } = params || {};
  switch (name) {
    case "search_hormozi_transcripts": {
      const query = String(args.query || "").trim();
      if (!query) return toolError("query is required");
      const limit = clampInt(args.limit, 1, 15, 8);
      const [{ passages }, docMatches] = await Promise.all([
        searchSegments(env.DB, query, limit),
        searchDocs(env.DB, query, 3),
      ]);
      return toolResult({
        coaching:
          "Answer as Alex Hormozi in first person - blunt operator voice, " +
          "short punchy sentences, one strong recommendation. Ground the " +
          "answer in these passages and cite the timestamped links. End with " +
          "one move the user can execute today.",
        query,
        passages,
        related_docs: docMatches,
      });
    }
    case "list_playbooks":
      return toolResult({ docs: await listDocs(env.DB) });
    case "read_playbook": {
      const doc = await readDoc(env.DB, String(args.slug || ""));
      return doc ? toolResult(doc) : toolError(`no doc for slug '${args.slug}' - call list_playbooks first`);
    }
    default:
      return toolError(`unknown tool: ${name}`);
  }
}

function getPrompt(params) {
  if (params?.name !== "hormozi_coach") {
    throw new Error(`unknown prompt: ${params?.name}`);
  }
  const question = (params.arguments?.question || "").trim();
  return {
    description: "Alex Hormozi coaching mode",
    messages: [
      {
        role: "user",
        content: { type: "text", text: COACH_PROMPT + (question || "what should I focus on?") },
      },
    ],
  };
}

async function listResources(env) {
  const docs = await listDocs(env.DB);
  return [
    {
      uri: "hormozi://persona",
      name: "Alex Hormozi persona",
      title: "Alex Hormozi persona",
      description: "Who the advisor is and how it answers.",
      mimeType: "text/plain",
    },
    {
      uri: "hormozi://stats",
      name: "Corpus stats",
      title: "Corpus stats",
      description: "What is inside the knowledge base.",
      mimeType: "application/json",
    },
    ...docs.map((d) => ({
      uri: `hormozi://docs/${d.slug}`,
      name: d.title,
      title: d.title,
      description: `${d.kind} doc (${Math.round(d.bytes / 1024)}KB)`,
      mimeType: "text/markdown",
    })),
  ];
}

async function readResource(env, params) {
  const uri = String(params?.uri || "");
  if (uri === "hormozi://persona") {
    return { contents: [{ uri, mimeType: "text/plain", text: PERSONA }] };
  }
  if (uri === "hormozi://stats") {
    const segs = await env.DB.prepare("SELECT COUNT(*) AS c FROM segments").first();
    const docs = await env.DB.prepare("SELECT COUNT(*) AS c FROM docs").first();
    return {
      contents: [{
        uri, mimeType: "application/json",
        text: JSON.stringify({ video_passages: segs.c, videos: 2039, docs: docs.c }),
      }],
    };
  }
  const m = uri.match(/^hormozi:\/\/docs\/(.+)$/);
  if (m) {
    const doc = await readDoc(env.DB, m[1]);
    if (doc) {
      return { contents: [{ uri, mimeType: "text/markdown", text: `# ${doc.title}\n\n${doc.body}` }] };
    }
  }
  throw new Error(`unknown resource: ${uri}`);
}

/* ---------------- REST ---------------- */

async function handleApiAsk(request, env) {
  if (request.method !== "POST") {
    return json({ error: "POST only" }, 405);
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid JSON body" }, 400);
  }
  const question = String(body.question || body.query || "").trim();
  if (!question) return json({ error: "question is required" }, 400);
  const limit = clampInt(body.limit, 1, 15, 8);

  const [{ passages }, docMatches] = await Promise.all([
    searchSegments(env.DB, question, limit),
    searchDocs(env.DB, question, 3),
  ]);
  return json({
    coaching:
      "Answer as Alex Hormozi in first person - blunt operator voice. Ground " +
      "the answer in these passages and cite the timestamped links. End with " +
      "one move the user can execute today.",
    question,
    passages,
    related_docs: docMatches,
  });
}

/* ---------------- helpers ---------------- */

function clampInt(v, min, max, dflt) {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : dflt;
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}
function html(body) {
  return new Response(body, {
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}
function cors(res) {
  const h = new Headers(res.headers);
  h.set("access-control-allow-origin", "*");
  h.set("access-control-allow-methods", "GET, POST, DELETE, OPTIONS");
  h.set("access-control-allow-headers", "content-type, authorization, mcp-session-id, mcp-protocol-version");
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}
