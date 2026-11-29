-- ask-hormozi corpus schema
-- One FTS5 table for 9,330 timestamped video segments, one for reference docs
-- (playbooks, course lessons, frameworks, prompt templates).

CREATE VIRTUAL TABLE IF NOT EXISTS segments USING fts5(
  title,
  context,
  episode_id UNINDEXED,
  published UNINDEXED,
  start_seconds UNINDEXED,
  end_seconds UNINDEXED,
  timestamp_url UNINDEXED,
  tokenize = 'porter unicode61'
);

CREATE VIRTUAL TABLE IF NOT EXISTS docs USING fts5(
  title,
  body,
  slug UNINDEXED,
  kind UNINDEXED,
  part UNINDEXED,
  tokenize = 'porter unicode61'
);

DROP TABLE IF EXISTS probe;
