#!/usr/bin/env python3
"""Build SQL seed files for the ask-hormozi D1 corpus.

Reads the bundled MoreMozi corpus (segments/<episode>/<start>.md) plus the
reference docs (playbooks, course transcripts, frameworks, prompts) from the
hormozi-claude-code-brain repo and writes batched INSERT statements under seed/.

Usage: python3 scripts/build_seed.py [--corpus DIR] [--docs DIR] [--out DIR]
"""

from __future__ import annotations

import argparse
import re
from pathlib import Path

# Max bytes per INSERT statement. D1 enforces SQLITE_TOOBIG per statement;
# measured limit is under 100KB - cap at 45KB. Doc bodies are chunked to
# DOC_PART_BYTES so no single row exceeds the cap either.
MAX_STMT_BYTES = 45_000
MAX_FILE_BYTES = 3_500_000
DOC_PART_BYTES = 38_000

DOC_DIRS = [
    ("playbooks", "playbook"),
    ("course-transcripts", "course"),
    ("frameworks", "framework"),
    ("prompts", "prompt"),
]

FRONTMATTER_RE = re.compile(r"\A---\n(.*?)\n---\n", re.DOTALL)


def sql_str(value: str) -> str:
    return "'" + value.replace("'", "''") + "'"


def parse_frontmatter(text: str) -> tuple[dict[str, str], str]:
    match = FRONTMATTER_RE.match(text)
    if not match:
        return {}, text
    meta: dict[str, str] = {}
    for line in match.group(1).splitlines():
        if ":" not in line:
            continue
        key, _, raw = line.partition(":")
        meta[key.strip()] = raw.strip().strip('"').strip("'")
    return meta, text[match.end():]


def segment_context(body: str) -> str:
    """Strip the '# Title — MM:SS' heading and trailing Source: line."""
    body = body.split("\n\nSource:", 1)[0].strip()
    lines = body.splitlines()
    if lines and lines[0].startswith("# "):
        body = "\n".join(lines[1:]).strip()
    return body


def slugify(name: str) -> str:
    stem = Path(name).stem
    # Strip "$100M Playbook_ " prefix and "-- Alex Hormozi -- $100M, 2025" tail.
    stem = re.sub(r"^\$?100M\s+Playbook_\s*", "", stem, flags=re.IGNORECASE)
    stem = stem.split("--")[0]
    stem = re.sub(r"^\d+-", "", stem)  # prompt files: 01-grand-slam-...
    slug = re.sub(r"[^a-z0-9]+", "-", stem.lower()).strip("-")
    return slug or "doc"


GENERIC_HEADINGS = {"acquisition.com", "alex hormozi"}


def doc_title(filename: str, body: str) -> str:
    for line in body.splitlines():
        if line.startswith("# "):
            heading = line[2:].strip()
            if heading.lower() not in GENERIC_HEADINGS:
                return heading
    stem = Path(filename).stem
    stem = re.sub(r"^\$100M Playbook_\s*", "", stem)
    stem = stem.split("--")[0].strip()
    return stem.replace("-", " ").replace("_", " ").title()


def chunk_text(body: str) -> list[str]:
    """Split a doc body into <= DOC_PART_BYTES chunks at whitespace."""
    if len(body.encode()) <= DOC_PART_BYTES:
        return [body]
    parts: list[str] = []
    rest = body
    while rest:
        if len(rest.encode()) <= DOC_PART_BYTES:
            parts.append(rest)
            break
        cut = rest[:DOC_PART_BYTES]
        split_at = cut.rfind("\n\n")
        if split_at < DOC_PART_BYTES // 2:
            split_at = max(cut.rfind("\n"), cut.rfind(" "))
        if split_at <= 0:
            split_at = DOC_PART_BYTES
        parts.append(rest[:split_at])
        rest = rest[split_at:].lstrip("\n")
    return parts


def write_batches(rows: list[str], out_dir: Path, prefix: str,
                  table: str, cols: str) -> int:
    """Emit INSERT statements capped by statement bytes, grouped into files
    capped by file bytes (fewer remote roundtrips)."""
    header = f"INSERT INTO {table} ({cols}) VALUES\n  "
    statements: list[str] = []
    buf: list[str] = []
    size = 0
    for row in rows:
        add = len(row.encode()) + 3
        if buf and size + add > MAX_STMT_BYTES:
            statements.append(header + ",\n  ".join(buf) + ";\n")
            buf, size = [], 0
        buf.append(row)
        size += add
    if buf:
        statements.append(header + ",\n  ".join(buf) + ";\n")

    files = 0
    cur: list[str] = []
    cur_size = 0
    for stmt in statements:
        if cur and cur_size + len(stmt.encode()) > MAX_FILE_BYTES:
            (out_dir / f"{prefix}-{files:03d}.sql").write_text(
                "".join(cur), encoding="utf-8"
            )
            files += 1
            cur, cur_size = [], 0
        cur.append(stmt)
        cur_size += len(stmt.encode())
    if cur:
        (out_dir / f"{prefix}-{files:03d}.sql").write_text(
            "".join(cur), encoding="utf-8"
        )
        files += 1
    return files


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--corpus",
        type=Path,
        default=Path(
            "~/claude project/alex hormozi ai/ask-hormozi/corpus"
        ).expanduser(),
    )
    parser.add_argument(
        "--docs",
        type=Path,
        default=Path("~/claude project/alex hormozi ai").expanduser(),
    )
    parser.add_argument("--out", type=Path, default=Path("seed"))
    args = parser.parse_args()

    args.out.mkdir(parents=True, exist_ok=True)
    for old in args.out.glob("*.sql"):
        old.unlink()

    seg_rows: list[str] = []
    seg_root = args.corpus / "segments"
    skipped = 0
    for seg_file in sorted(seg_root.glob("*/*.md")):
        meta, body = parse_frontmatter(seg_file.read_text(encoding="utf-8"))
        context = segment_context(body)
        words = re.findall(r"\w+", context)
        if len(words) < 12:
            skipped += 1
            continue
        episode_id = meta.get("episode_id") or seg_file.parent.name
        start = int(float(meta.get("start_seconds") or seg_file.stem))
        end = int(float(meta.get("end_seconds") or start + 90))
        ts_url = meta.get("timestamp_url") or (
            f"https://www.youtube.com/watch?v={episode_id}&t={start}s"
        )
        seg_rows.append(
            "(" + ", ".join([
                sql_str(meta.get("title") or episode_id),
                sql_str(context),
                sql_str(episode_id),
                sql_str(meta.get("published") or ""),
                str(start),
                str(end),
                sql_str(ts_url),
            ]) + ")"
        )

    seg_files = write_batches(
        seg_rows, args.out, "segments",
        "segments", "title, context, episode_id, published, "
        "start_seconds, end_seconds, timestamp_url",
    )

    doc_rows: list[str] = []
    for dirname, kind in DOC_DIRS:
        doc_dir = args.docs / dirname
        if not doc_dir.exists():
            continue
        for doc_file in sorted(doc_dir.iterdir()):
            if doc_file.suffix not in {".md", ".txt"}:
                continue
            body = doc_file.read_text(encoding="utf-8").strip()
            if not body:
                continue
            slug = f"{kind}/{slugify(doc_file.stem)}"
            title = doc_title(doc_file.name, body)
            for part_no, chunk in enumerate(chunk_text(body), start=1):
                doc_rows.append(
                    "(" + ", ".join([
                        sql_str(title), sql_str(chunk), sql_str(slug),
                        sql_str(kind), str(part_no),
                    ]) + ")"
                )

    doc_files = write_batches(
        doc_rows, args.out, "docs", "docs", "title, body, slug, kind, part"
    )

    print(
        f"segments: {len(seg_rows)} rows -> {seg_files} files "
        f"({skipped} skipped, too thin)"
    )
    print(f"docs: {len(doc_rows)} rows -> {doc_files} files")


if __name__ == "__main__":
    main()
