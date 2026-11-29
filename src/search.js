// Search over the D1 FTS5 corpus. Mirrors the local ask-hormozi BM25 flow:
// extract meaningful terms -> OR match -> bm25 rank -> per-episode diversity.

const STOPWORDS = new Set((
  "a about an and alex are be been being brand brands can could did do does " +
  "ecom ecommerce hormozi for from had has have he how i improve in is it " +
  "may might my moremozi must of on or recommend recommends s say says " +
  "should take tell the think thinks to use uses using was we were what when " +
  "where which who why will with would you your"
).split(" "));

const MAX_PER_EPISODE = 2;

export function extractTerms(query) {
  const words = (query.replace(/[^\w\s]/g, " ").match(/\w+/g) || []);
  const meaningful = words.filter((w) => !STOPWORDS.has(w.toLowerCase()));
  return meaningful.length ? meaningful : words;
}

function buildMatchQuery(terms) {
  // FTS5: quote each term to neutralize syntax, OR them for recall.
  return terms
    .map((t) => `"${t.replace(/"/g, "")}"`)
    .filter((t) => t.length > 2)
    .join(" OR ");
}

export async function searchSegments(db, question, limit = 8) {
  const terms = extractTerms(question);
  const match = buildMatchQuery(terms);
  if (!match) return { passages: [], terms: [] };

  const rawLimit = Math.min(Math.max(limit * 4, 25), 100);
  const { results } = await db
    .prepare(
      `SELECT title, context, episode_id, published, start_seconds,
              end_seconds, timestamp_url,
              bm25(segments, 6.0, 1.0) AS rank
       FROM segments
       WHERE segments MATCH ?
       ORDER BY rank
       LIMIT ?`
    )
    .bind(match, rawLimit)
    .all();

  const counts = new Map();
  const passages = [];
  for (const row of results || []) {
    const seen = counts.get(row.episode_id) || 0;
    if (seen >= MAX_PER_EPISODE) continue;
    counts.set(row.episode_id, seen + 1);
    passages.push({
      title: row.title,
      episode_id: row.episode_id,
      published: row.published,
      start_seconds: row.start_seconds,
      end_seconds: row.end_seconds,
      timestamp: formatTs(row.start_seconds),
      passage: row.context,
      citation_url: row.timestamp_url,
      video_url: `https://www.youtube.com/watch?v=${row.episode_id}`,
    });
    if (passages.length >= limit) break;
  }
  return { passages, terms };
}

export async function searchDocs(db, question, limit = 3) {
  const terms = extractTerms(question);
  const match = buildMatchQuery(terms);
  if (!match) return [];

  const { results } = await db
    .prepare(
      `SELECT title, slug, kind,
              snippet(docs, 1, '>>>', '<<<', ' … ', 45) AS snippet,
              bm25(docs, 4.0, 1.0) AS rank
       FROM docs
       WHERE docs MATCH ?
       ORDER BY rank
       LIMIT ?`
    )
    .bind(match, limit * 4)
    .all();

  const seen = new Set();
  const matches = [];
  for (const row of results || []) {
    if (seen.has(row.slug)) continue;
    seen.add(row.slug);
    matches.push(row);
    if (matches.length >= limit) break;
  }
  return matches;
}

export async function readDoc(db, slug) {
  const { results } = await db
    .prepare(
      "SELECT title, slug, kind, body FROM docs WHERE slug = ? ORDER BY part"
    )
    .bind(slug)
    .all();
  if (!results?.length) return null;
  return {
    title: results[0].title,
    slug: results[0].slug,
    kind: results[0].kind,
    body: results.map((r) => r.body).join("\n"),
  };
}

export async function listDocs(db, kind) {
  const { results } = kind
    ? await db
        .prepare(
          "SELECT title, slug, kind, SUM(length(body)) AS bytes " +
          "FROM docs WHERE kind = ? GROUP BY slug ORDER BY slug"
        )
        .bind(kind)
        .all()
    : await db
        .prepare(
          "SELECT title, slug, kind, SUM(length(body)) AS bytes " +
          "FROM docs GROUP BY slug ORDER BY kind, slug"
        )
        .all();
  return results || [];
}

function formatTs(seconds) {
  const s = Math.max(0, Number(seconds) || 0);
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${m}:${ss}`;
}
