"""Lightweight HTTP server for phonetic song search (stdlib only)."""

import json
import os
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

from search_engine import SearchEngine

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
HTML_PATH = os.path.join(BASE_DIR, "index.html")
HOST = "0.0.0.0"
PORT = 8765

ENGINE = SearchEngine()


class SearchHandler(BaseHTTPRequestHandler):
    def _send_json(self, payload: dict, status: int = 200) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path in ("/", "/index.html"):
            try:
                with open(HTML_PATH, "rb") as f:
                    body = f.read()
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
            except OSError:
                self._send_json({"error": "index.html not found"}, status=500)
            return

        if parsed.path == "/search":
            params = parse_qs(parsed.query)
            q = params.get("q", [""])[0]
            t0 = time.perf_counter()
            data = ENGINE.search(q, limit=5)
            data["elapsed_ms"] = round((time.perf_counter() - t0) * 1000, 2)
            self._send_json(data)
            return

        self._send_json({"error": "Not found"}, status=404)

    def log_message(self, fmt: str, *args) -> None:
        # Keep stdout clean while serving
        return


def main() -> None:
    server = ThreadingHTTPServer((HOST, PORT), SearchHandler)
    print(f"SongSearch listening on http://{HOST}:{PORT}/ (loaded {len(ENGINE.entries)} first lines)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
