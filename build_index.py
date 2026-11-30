#!/usr/bin/env python3
"""
SAVEPOINT — Static Markdown Index Builder (Zero External Dependencies)
Scans posts/*.md, extracts YAML frontmatter metadata, and writes posts/index.json.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

POSTS_DIR = Path(__file__).resolve().parent / "posts"
INDEX_PATH = POSTS_DIR / "index.json"


def parse_frontmatter(raw: str) -> dict:
    normalized = raw.replace("\r\n", "\n")
    if not normalized.startswith("---\n"):
        return {}
    end_idx = normalized.find("\n---\n", 4)
    if end_idx == -1:
        return {}

    block = normalized[4:end_idx]
    meta: dict = {}
    current_list_key: str | None = None

    for line in block.split("\n"):
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        if re.match(r"^\s*-\s+", line) and current_list_key:
            val = re.sub(r"^\s*-\s+", "", line).strip().strip('"').strip("'")
            meta.setdefault(current_list_key, []).append(val)
            continue

        if ":" not in line:
            continue
        key, value = line.split(":", 1)
        key = key.strip()
        value = value.strip()

        if value == "":
            meta[key] = []
            current_list_key = key
            continue

        current_list_key = None
        if value.startswith("[") and value.endswith("]"):
            items = [
                item.strip().strip('"').strip("'")
                for item in value[1:-1].split(",")
                if item.strip()
            ]
            meta[key] = items
        elif value in ("true", "false"):
            meta[key] = value == "true"
        elif re.match(r"^\d+(\.\d+)?$", value):
            meta[key] = float(value) if "." in value else int(value)
        else:
            meta[key] = value.strip('"').strip("'")

    return meta


def rebuild_index() -> list[dict]:
    POSTS_DIR.mkdir(parents=True, exist_ok=True)
    entries: list[dict] = []

    for md_file in sorted(POSTS_DIR.glob("*.md")):
        raw = md_file.read_text(encoding="utf-8")
        meta = parse_frontmatter(raw)
        slug = str(meta.get("slug") or md_file.stem)
        entries.append(
            {
                "file": md_file.name,
                "slug": slug,
                "title": meta.get("title", md_file.stem.replace("-", " ").title()),
                "date": str(meta.get("date", "2026-01-01")),
                "category": meta.get("category", "Essays"),
                "author": meta.get("author", "Editorial Desk"),
                "cover": meta.get(
                    "cover",
                    "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1030300/26950369fe4b03c2268620eb9815c8a246aa0b06/ss_26950369fe4b03c2268620eb9815c8a246aa0b06.1920x1080.jpg",
                ),
                "summary": meta.get("summary", ""),
                "featured": bool(meta.get("featured", False)),
                "tags": meta.get("tags", []),
                "score": meta.get("score"),
            }
        )

    entries.sort(key=lambda item: item["date"], reverse=True)
    INDEX_PATH.write_text(json.dumps(entries, indent=2) + "\n", encoding="utf-8")
    return entries


if __name__ == "__main__":
    result = rebuild_index()
    print(f"Indexed {len(result)} Markdown posts -> {INDEX_PATH}")
