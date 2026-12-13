#!/usr/bin/env python3
"""
public_proxy.py — Zero-friction read-only public viewer proxy for Atrui's trycloudflare tunnel.

Listens on 127.0.0.1:28785 and forwards ONLY GET/HEAD requests to Atrui (:28784)
with Atrui's read-only viewer Bearer token (loaded from .atrui/public_viewer_token,
never logged). Blocks all mutating methods (POST/PUT/PATCH/DELETE) with HTTP 403.

Also exposes, all read-only and all from local files:
  - GET /                  : the one-page live dashboard (scripts/dashboard.html)
  - GET /dashboard         : the same page, for a link that names it
  - GET /assets/<name>     : the brand mark and the three brand faces
  - GET /telemetry.json    : live Sunday ETA & ratio tracker JSON (TELEMETRY.json)
  - GET /telemetry/history.json : the daemon's last 20 minutes of samples
  - GET /receipt           : the same tracker as Markdown (SIDECAR_LIVE.md)
  - GET /console           : Atrui's own console, still read-only
  - GET /replay            : the run as a time-lapse (scripts/replay.html)
  - GET /replay/data.jsonl : the 30-second snapshots it plays (.atrui/timeline_replay.jsonl)
  - GET /replay/meta.json  : when Hour 0 was, when the run ends, and whether it has ended

Once the run's cutoff has passed, "/" also shows a "Watch 2-Min Run Replay"
banner.  Add ?banner=1 to "/" to preview it before then.
"""
from __future__ import annotations

import argparse
import gzip
import datetime as dt
import json
import time
from pathlib import Path
from typing import Callable
from zoneinfo import ZoneInfo

import aiohttp
from aiohttp import web

HOP_BY_HOP = {
    "connection", "keep-alive", "proxy-authenticate", "proxy-authorization",
    "te", "trailers", "transfer-encoding", "upgrade", "host", "content-length",
    "accept-encoding",
}


def load_token(token_file: Path) -> str:
    if not token_file.exists():
        raise RuntimeError(f"Viewer token file missing: {token_file}")
    tok = token_file.read_text(encoding="utf-8").strip()
    if not tok:
        raise RuntimeError("Viewer token file is empty")
    return tok


# Only these files are ever read off disk for the page: the mark, the favicon,
# the three faces Atrui ships and their licence. A request for anything else
# falls through to Atrui, so the allowlist cannot be walked out of.
PUBLIC_ASSETS = {
    "logo.svg": ("image/svg+xml", None),
    "favicon.svg": ("image/svg+xml", None),
    "fonts/inter-latin.woff2": ("font/woff2", None),
    "fonts/jetbrains-mono-latin.woff2": ("font/woff2", None),
    "fonts/departure-mono.woff2": ("font/woff2", None),
    "fonts/LICENSE.txt": ("text/plain", "utf-8"),
}


# Saturday 7:00 PM EST, the same cutoff receipt.py uses.  The recorder also saves
# it to .atrui/timeline_replay_meta.json; that file wins if it exists.
DEFAULT_DEADLINE_TS = 1797120000.0

REPLAY_BANNER = """<style>
.replay-banner{display:flex;flex:none;align-items:center;justify-content:center;gap:14px;padding:10px 20px;
background:var(--accent);color:var(--on-accent);font:600 14px/1.3 var(--sans);text-decoration:none;
border-bottom:1px solid var(--accent-deep)}
.replay-banner:hover{background:var(--accent-bright);color:var(--on-accent)}
.replay-banner__cta{padding:4px 12px;border-radius:8px;background:var(--on-accent);color:var(--accent-bright);
font:600 12.5px/1.4 var(--mono);white-space:nowrap}
.replay-banner__sub{font-weight:400;opacity:.8}
@media (max-width:640px){.replay-banner__sub{display:none}}
</style>
<a class="replay-banner" href="/replay" id="replay-banner">
<span>&#9654; Watch 2-Min Run Replay</span>
<span class="replay-banner__sub">the whole run, Hour 0 to cutoff, as a time-lapse</span>
<span class="replay-banner__cta">Play &rarr;</span></a>
"""


def read_replay_meta(root: Path) -> dict:
    """Hour 0 and the cutoff, as the recorder saved them (or sensible defaults)."""
    meta: dict = {}
    try:
        loaded = json.loads((root / ".atrui" / "timeline_replay_meta.json").read_text(encoding="utf-8"))
        if isinstance(loaded, dict):
            meta = loaded
    except (OSError, ValueError):
        pass
    meta.setdefault("deadline_ts", DEFAULT_DEADLINE_TS)
    return meta


def cutoff_label(deadline_ts: float) -> str:
    when = dt.datetime.fromtimestamp(deadline_ts, ZoneInfo("America/New_York"))
    return when.strftime("%a %b %d %-I:%M %p %Z")


def create_app(root: Path, upstream: str, token: str, clock: Callable[[], float] = time.time) -> web.Application:
    app = web.Application()
    upstream_base = upstream.rstrip("/")
    replay_cache: dict = {"key": None, "raw": b"", "gz": b""}

    async def on_startup(app_inst: web.Application) -> None:
        connector = aiohttp.TCPConnector(limit=128)
        app_inst["client"] = aiohttp.ClientSession(
            connector=connector,
            auto_decompress=False,
            timeout=aiohttp.ClientTimeout(total=None, sock_connect=10, sock_read=None),
        )

    async def on_cleanup(app_inst: web.Application) -> None:
        await app_inst["client"].close()

    app.on_startup.append(on_startup)
    app.on_cleanup.append(on_cleanup)

    async def handle_telemetry(request: web.Request) -> web.Response:
        p = root / "TELEMETRY.json"
        if not p.exists():
            return web.Response(status=404, text="TELEMETRY.json not ready yet\n")
        return web.Response(
            text=p.read_text(encoding="utf-8", errors="replace"),
            content_type="application/json",
            headers={"Cache-Control": "no-cache", "Access-Control-Allow-Origin": "*"},
        )

    async def handle_receipt(request: web.Request) -> web.Response:
        p = root / "SIDECAR_LIVE.md"
        if not p.exists():
            p = root / "FINAL_RECEIPT.md"
        if not p.exists():
            return web.Response(status=404, text="Receipt not ready yet\n")
        return web.Response(
            text=p.read_text(encoding="utf-8", errors="replace"),
            content_type="text/markdown",
            charset="utf-8",
            headers={"Cache-Control": "no-cache"},
        )

    async def handle_dashboard(request: web.Request) -> web.Response:
        p = root / "scripts" / "dashboard.html"
        if not p.exists():
            return web.Response(status=503, text="Dashboard not installed yet.\n")
        page = p.read_text(encoding="utf-8")
        run_is_over = clock() >= float(read_replay_meta(root)["deadline_ts"])
        if (run_is_over or request.query.get("banner") == "1") and (root / "scripts" / "replay.html").exists():
            page = page.replace("<body>", "<body>\n" + REPLAY_BANNER, 1)
        return web.Response(
            body=page.encode("utf-8"),
            content_type="text/html",
            charset="utf-8",
            headers={"Cache-Control": "no-cache"},
        )

    async def handle_replay_page(request: web.Request) -> web.Response:
        p = root / "scripts" / "replay.html"
        if not p.exists():
            return web.Response(status=503, text="Replay page not installed yet.\n")
        return web.Response(
            body=p.read_bytes(),
            content_type="text/html",
            charset="utf-8",
            headers={"Cache-Control": "no-cache"},
        )

    async def handle_replay_meta(request: web.Request) -> web.Response:
        meta = read_replay_meta(root)
        if "run_start_ts" not in meta:
            return web.json_response({"error": "replay diary not started yet"}, status=404)
        deadline_ts = float(meta["deadline_ts"])
        meta["now"] = round(clock(), 1)
        meta["finished"] = clock() >= deadline_ts
        meta["deadline_label"] = cutoff_label(deadline_ts)
        return web.json_response(meta, headers={"Cache-Control": "no-cache"})

    async def handle_replay_data(request: web.Request) -> web.Response:
        """The snapshots, gzip-compressed once per change instead of once per viewer."""
        p = root / ".atrui" / "timeline_replay.jsonl"
        try:
            st = p.stat()
        except OSError:
            return web.Response(status=404, text="Replay diary not started yet\n")
        key = (st.st_mtime_ns, st.st_size)
        if replay_cache["key"] != key:
            raw = p.read_bytes()
            raw = raw[: raw.rfind(b"\n") + 1]  # never serve a half-written last line
            replay_cache.update(key=key, raw=raw, gz=gzip.compress(raw, compresslevel=6))
        etag = f'"{key[0]}-{key[1]}"'
        headers = {"Cache-Control": "no-cache", "ETag": etag, "Vary": "Accept-Encoding"}
        if request.headers.get("If-None-Match") == etag:
            return web.Response(status=304, headers=headers)
        if "gzip" in request.headers.get("Accept-Encoding", "").lower():
            headers["Content-Encoding"] = "gzip"
            return web.Response(body=replay_cache["gz"], content_type="application/x-ndjson", headers=headers)
        return web.Response(body=replay_cache["raw"], content_type="application/x-ndjson", headers=headers)

    async def handle_asset(request: web.Request) -> web.Response:
        name = request.match_info["name"]
        entry = PUBLIC_ASSETS.get(name)
        if entry is None:
            return web.Response(status=404, text="Not found\n")
        p = root / "scripts" / "public_assets" / name
        if not p.exists():
            return web.Response(status=404, text="Not found\n")
        content_type, charset = entry
        return web.Response(
            body=p.read_bytes(),
            content_type=content_type,
            charset=charset,
            headers={"Cache-Control": "public, max-age=86400"},
        )

    async def handle_history(request: web.Request) -> web.Response:
        """The daemon's rolling samples, trimmed to what a chart needs."""
        p = root / ".atrui" / "telemetry_history.jsonl"
        samples: list[dict[str, float]] = []
        if p.exists():
            try:
                for line in p.read_text(encoding="utf-8", errors="replace").splitlines()[-240:]:
                    if not line.strip():
                        continue
                    try:
                        raw = json.loads(line)
                    except json.JSONDecodeError:
                        continue
                    if not isinstance(raw, dict):
                        continue
                    samples.append(
                        {
                            "t": float(raw.get("ts", 0) or 0),
                            "tokens": float(raw.get("tokens", 0) or 0),
                            "commits": float(raw.get("commits", 0) or 0),
                            "usd": float(raw.get("usd", 0) or 0),
                        }
                    )
            except OSError:
                samples = []
        return web.json_response(
            samples,
            headers={"Cache-Control": "no-cache", "Access-Control-Allow-Origin": "*"},
        )

    async def handle_console(request: web.Request) -> web.StreamResponse:
        """Atrui's console root. Its own assets keep using the catch-all."""
        request["upstream_path"] = "/"
        return await proxy_handler(request)

    async def proxy_handler(request: web.Request) -> web.StreamResponse:
        if request.method not in ("GET", "HEAD"):
            return web.json_response(
                {"error": "Public link is read-only (viewer mode)."},
                status=403,
            )

        target_url = f"{upstream_base}{request.get('upstream_path', request.raw_path)}"
        fwd_headers = {}
        for k, v in request.headers.items():
            kl = k.lower()
            if kl in HOP_BY_HOP or kl in ("authorization", "cookie"):
                continue
            fwd_headers[k] = v
        # Ensure Atrui treats every public tunnel visitor strictly as look-only viewer
        fwd_headers["Authorization"] = f"Bearer {token}"
        fwd_headers["X-Forwarded-For"] = request.headers.get("CF-Connecting-IP") or request.remote or "0.0.0.0"

        client: aiohttp.ClientSession = request.app["client"]
        try:
            async with client.request(
                request.method,
                target_url,
                headers=fwd_headers,
                allow_redirects=False,
            ) as up:
                resp_headers = {}
                for k, v in up.headers.items():
                    kl = k.lower()
                    if kl in HOP_BY_HOP or kl == "set-cookie":
                        continue
                    resp_headers[k] = v

                # Stream SSE / large responses cleanly without buffering
                ct = up.headers.get("Content-Type", "")
                if "text/event-stream" in ct.lower():
                    resp_headers["Cache-Control"] = "no-cache"
                    resp_headers["X-Accel-Buffering"] = "no"
                    stream = web.StreamResponse(status=up.status, headers=resp_headers)
                    await stream.prepare(request)
                    try:
                        async for chunk in up.content.iter_any():
                            await stream.write(chunk)
                    except (ConnectionResetError, aiohttp.ClientError):
                        pass
                    return stream

                body = await up.read()
                ae = request.headers.get("Accept-Encoding", "")
                if (
                    len(body) > 4096
                    and "gzip" in ae.lower()
                    and "content-encoding" not in {k.lower() for k in resp_headers}
                ):
                    body = gzip.compress(body, compresslevel=5)
                    resp_headers["Content-Encoding"] = "gzip"
                    resp_headers["Vary"] = "Accept-Encoding"
                return web.Response(status=up.status, body=body, headers=resp_headers)
        except Exception as exc:
            return web.Response(status=502, text=f"Upstream Atrui dashboard temporarily unavailable: {type(exc).__name__}\n")

    app.router.add_get("/", handle_dashboard)
    app.router.add_get("/dashboard", handle_dashboard)
    app.router.add_get("/replay", handle_replay_page)
    app.router.add_get("/replay/", handle_replay_page)
    app.router.add_get("/replay/meta.json", handle_replay_meta)
    app.router.add_get("/replay/data.jsonl", handle_replay_data)
    app.router.add_get("/assets/{name:.+}", handle_asset)
    app.router.add_get("/telemetry.json", handle_telemetry)
    app.router.add_get("/telemetry/history.json", handle_history)
    app.router.add_get("/receipt", handle_receipt)
    app.router.add_get("/console", handle_console)
    app.router.add_route("*", "/{tail:.*}", proxy_handler)
    return app


def main() -> int:
    parser = argparse.ArgumentParser(description="Read-only public viewer proxy for Atrui dashboard")
    parser.add_argument("--dir", default=str(Path(__file__).resolve().parent.parent))
    parser.add_argument("--listen", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=28785)
    parser.add_argument("--upstream", default="http://127.0.0.1:28784")
    args = parser.parse_args()

    root = Path(args.dir).resolve()
    token = load_token(root / ".atrui" / "public_viewer_token")
    app = create_app(root, args.upstream, token)
    print(f"[public_proxy] listening on http://{args.listen}:{args.port} -> {args.upstream} (read-only viewer)", flush=True)
    web.run_app(app, host=args.listen, port=args.port, print=None)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
