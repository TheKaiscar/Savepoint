#!/usr/bin/env python3
"""
SAVEPOINT — Local Development & Markdown Publishing Server (Python 3 Stdlib Only)
Serves the static blog AND exposes lightweight local APIs so the built-in Write Studio
can save posts directly into posts/<slug>.md, upload cover artwork, and rebuild posts/index.json.

Usage:
    python3 server.py          # Starts on http://127.0.0.1:4173
    python3 server.py 8080     # Custom port
"""

from __future__ import annotations

import base64
import json
import re
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

from build_index import rebuild_index

ROOT_DIR = Path(__file__).resolve().parent
POSTS_DIR = ROOT_DIR / "posts"
UPLOADS_DIR = ROOT_DIR / "assets" / "images" / "uploads"


def safe_slug(value: str) -> str:
    cleaned = re.sub(r"[^a-z0-9-]+", "-", value.lower()).strip("-")
    return cleaned or "untitled-post"


class SavepointHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT_DIR), **kwargs)

    def send_json(self, status: int, payload: dict):
        data = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/write" or parsed.path.startswith("/write/"):
            self.send_response(302)
            self.send_header("Location", f"/#{parsed.path}")
            self.end_headers()
            return
        if parsed.path == "/api/health":
            self.send_json(200, {"ok": True, "writable": True, "service": "savepoint-cms"})
            return
        if parsed.path == "/posts/index.json":
            rebuild_index()
        super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0 or length > 15 * 1024 * 1024:
            self.send_json(400, {"error": "Invalid payload size"})
            return

        try:
            body = json.loads(self.rfile.read(length).decode("utf-8"))
        except Exception:
            self.send_json(400, {"error": "Invalid JSON"})
            return

        if parsed.path == "/api/posts":
            slug = safe_slug(str(body.get("slug", "")))
            markdown = str(body.get("markdown", ""))
            if not markdown.strip():
                self.send_json(400, {"error": "Markdown body is required"})
                return
            POSTS_DIR.mkdir(parents=True, exist_ok=True)
            target = POSTS_DIR / f"{slug}.md"
            target.write_text(markdown, encoding="utf-8")
            rebuild_index()
            self.send_json(200, {"ok": True, "slug": slug, "file": f"posts/{slug}.md"})
            return

        if parsed.path == "/api/upload":
            filename = str(body.get("filename", "upload.png"))
            data_url = str(body.get("dataUrl", ""))
            match = re.match(r"^data:image/(png|jpeg|jpg|webp|gif);base64,(.+)$", data_url, re.I)
            if not match:
                self.send_json(400, {"error": "Unsupported image data"})
                return
            ext = match.group(1).lower().replace("jpeg", "jpg")
            raw_bytes = base64.b64decode(match.group(2))
            stem = safe_slug(Path(filename).stem)[:48]
            UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
            out_file = UPLOADS_DIR / f"{stem}.{ext}"
            out_file.write_bytes(raw_bytes)
            rel_path = f"assets/images/uploads/{out_file.name}"
            self.send_json(200, {"ok": True, "path": rel_path})
            return

        self.send_json(404, {"error": "Not found"})

    def log_message(self, format: str, *args):
        sys.stderr.write(f"[savepoint] {self.address_string()} - {format % args}\n")


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 4173
    rebuild_index()
    server = ThreadingHTTPServer(("127.0.0.1", port), SavepointHandler)
    print(f"SAVEPOINT running at http://127.0.0.1:{port} (Write Studio disk publishing enabled)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down Savepoint server.")


if __name__ == "__main__":
    main()
