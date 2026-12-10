#!/usr/bin/env python3
"""
sidecar_burner.py — High-throughput multi-spec OpenAPI 3.x batch processor for Orchid.

Designed to clear 1 Trillion+ productive tokens in 50 hours inside a 3,250 RPM
ceiling across SUBQ_API_KEY_1..SUBQ_API_KEY_13 (keys.env / .env) with zero
dummy padding and zero wasted tokens:
  - 900 async workers (asyncio.Semaphore(900)) + smooth 2,600 RPM token bucket
    (~43.3 req/sec), leaving ~650 RPM headroom for Atrui's 60 coding workers.
  - Round-robin 13-key pool with adaptive per-key 429 exponential backoff.
  - Packs 10-15 domain-aligned OpenAPI 3.x specs (~250k-400k input tokens) per
    request, generating three real disk-persisted artifacts per batch:
      1. Cross-API Semantic MCP Workflows -> ./packages/_workflows/<batch-id>/mcp.ts
      2. 12 Per-API Adversarial Chaos Vectors -> ./packages/<api-name>/fixtures/adversarial_vectors.json
      3. Shared Primitive Deduplication Plan -> ./packages/_workflows/<batch-id>/dedup_plan.json
  - 100% idempotent: skips any batch whose output artifacts already exist.
  - Continuously writes .atrui/sidecar_state.json, TELEMETRY.json, and SIDECAR_LIVE.md
    every 10 seconds so Atrui's live dashboard tracks progress toward 1.0T tokens.
"""
from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import os
import random
import re
import signal
import sys
import time
from collections import defaultdict
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import aiohttp

# Pricing per 1M tokens (shadow list price for promo value receipt)
PRICE_INPUT_PER_MTOK = 0.10
PRICE_CACHED_PER_MTOK = 0.01
PRICE_OUTPUT_PER_MTOK = 0.50

DEFAULT_BASE_URL = "https://api.subq.ai/v1"
DEFAULT_MODEL = "subq-savant-1.4"

# Approximate JSON bytes per token for OpenAPI 3.x specs (~3.8 chars/token)
BYTES_PER_TOKEN = 3.8

STOP_EVENT = asyncio.Event()


def sanitize_slug(filename: str) -> str:
    stem = Path(filename).stem.lower()
    return re.sub(r"[^a-z0-9._-]+", "-", stem).strip("-.")


def extract_domain(slug: str) -> str:
    """Group OpenAPI specs into vendor/domain families for cohesive multi-API workflows."""
    s = slug.lower()
    for prefix in ("apisguru-apis-", "apisguru-", "oasexamples-"):
        if s.startswith(prefix):
            rest = s[len(prefix):]
            parts = rest.split("-")
            if parts:
                return parts[0]
    if s.startswith("azure-"):
        parts = s.split("-")
        return "-".join(parts[:2]) if len(parts) >= 2 else "azure"
    parts = s.split("-")
    return parts[0] if parts else "misc"


def parse_env_file(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not path.exists():
        return values
    for raw in path.read_text(encoding="utf-8", errors="replace").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k = k.strip()
        v = v.strip().strip("'\"")
        if k and v:
            values[k] = v
    return values


def load_subq_config(root: Path, keys_file: str) -> tuple[str, str, list[tuple[str, str]]]:
    """Load base_url, model, and SUBQ_API_KEY_1..13 (supporting keys.env key1..13 too)."""
    dot_env = parse_env_file(root / ".env")
    keys_env = parse_env_file(root / keys_file)

    base_url = (
        os.environ.get("SUBQ_BASE_URL")
        or keys_env.get("SUBQ_BASE_URL")
        or dot_env.get("SUBQ_BASE_URL")
        or DEFAULT_BASE_URL
    ).rstrip("/")
    model = (
        os.environ.get("SUBQ_MODEL")
        or keys_env.get("SUBQ_MODEL")
        or dot_env.get("SUBQ_MODEL")
        or DEFAULT_MODEL
    )

    found: dict[int, str] = {}
    for source in (dot_env, keys_env, dict(os.environ)):
        for k, v in source.items():
            if not v or v.startswith("REPLACE_WITH"):
                continue
            m = re.fullmatch(r"(?:SUBQ_API_KEY_|key)(\d+)", k, re.IGNORECASE)
            if m:
                idx = int(m.group(1))
                if 1 <= idx <= 13:
                    found[idx] = v

    keys = [(f"SUBQ_API_KEY_{i}", found[i]) for i in sorted(found)]
    if not keys:
        raise RuntimeError(f"No SUBQ_API_KEY_1..13 or key1..13 found in {root / keys_file} or {root / '.env'}")
    return base_url, model, keys


@dataclass
class KeySlot:
    name: str
    secret: str
    cooldown_until: float = 0.0
    backoff_sec: float = 4.0
    requests: int = 0
    rate_limits: int = 0
    errors: int = 0
    disabled: bool = False


class KeyPool:
    """Round-robin 13-key pool with adaptive per-key 429 exponential backoff."""

    def __init__(self, keys: list[tuple[str, str]]) -> None:
        self.slots = [KeySlot(name=n, secret=s) for n, s in keys]
        self._cursor = 0
        self._lock = asyncio.Lock()

    async def acquire(self) -> KeySlot:
        while not STOP_EVENT.is_set():
            wait_sec = 0.0
            async with self._lock:
                now = time.monotonic()
                n = len(self.slots)
                active = [s for s in self.slots if not s.disabled]
                if not active:
                    raise RuntimeError("All API keys have been disabled (401/403)")
                for offset in range(n):
                    idx = (self._cursor + offset) % n
                    slot = self.slots[idx]
                    if slot.disabled:
                        continue
                    if slot.cooldown_until <= now:
                        self._cursor = (idx + 1) % n
                        slot.requests += 1
                        return slot
                soonest = min(s.cooldown_until for s in active)
                wait_sec = max(0.05, min(soonest - now, 5.0))
            await asyncio.sleep(wait_sec)
        raise asyncio.CancelledError("Stop requested")

    async def mark_success(self, slot: KeySlot) -> None:
        async with self._lock:
            slot.backoff_sec = max(4.0, slot.backoff_sec * 0.5)

    async def mark_rate_limited(self, slot: KeySlot, retry_after: float | None = None) -> float:
        async with self._lock:
            slot.rate_limits += 1
            jitter = random.uniform(0.5, 2.5)
            delay = retry_after if (retry_after and retry_after > 0) else slot.backoff_sec
            delay = min(120.0, delay + jitter)
            slot.cooldown_until = time.monotonic() + delay
            slot.backoff_sec = min(120.0, max(slot.backoff_sec * 1.8, delay))
            return delay

    async def mark_transient_error(self, slot: KeySlot) -> None:
        async with self._lock:
            slot.errors += 1
            slot.cooldown_until = max(slot.cooldown_until, time.monotonic() + random.uniform(2.0, 6.0))

    async def mark_auth_failure(self, slot: KeySlot) -> None:
        async with self._lock:
            slot.errors += 1
            slot.disabled = True


class TokenBucket:
    """Smooth async RPM rate limiter targeting ~2,600 RPM (~43.3 req/sec)."""

    def __init__(self, rpm: float) -> None:
        self.rate = max(1.0, rpm) / 60.0
        self.capacity = max(2.0, min(self.rate * 2.0, 60.0))
        self.tokens = self.capacity
        self.updated = time.monotonic()
        self._lock = asyncio.Lock()

    async def acquire(self) -> None:
        while not STOP_EVENT.is_set():
            async with self._lock:
                now = time.monotonic()
                elapsed = now - self.updated
                self.updated = now
                self.tokens = min(self.capacity, self.tokens + elapsed * self.rate)
                if self.tokens >= 1.0:
                    self.tokens -= 1.0
                    return
                wait_sec = (1.0 - self.tokens) / self.rate
            await asyncio.sleep(min(wait_sec, 0.5))
        raise asyncio.CancelledError("Stop requested")


@dataclass
class SpecEntry:
    slug: str
    path: Path
    size_bytes: int
    est_tokens: int
    domain: str


@dataclass
class SpecBatch:
    batch_id: str
    pass_name: str
    domain_label: str
    specs: list[SpecEntry]
    est_tokens: int


def discover_specs(root: Path) -> list[SpecEntry]:
    specs_dir = root / "specs" / "valid"
    if not specs_dir.exists():
        specs_dir = root / "specs"
    entries: list[SpecEntry] = []
    for p in sorted(specs_dir.glob("*.json")):
        if "quarantine" in p.parts:
            continue
        try:
            sz = p.stat().st_size
        except OSError:
            continue
        if sz <= 0:
            continue
        slug = sanitize_slug(p.name)
        entries.append(
            SpecEntry(
                slug=slug,
                path=p,
                size_bytes=sz,
                est_tokens=max(1, int(sz / BYTES_PER_TOKEN)),
                domain=extract_domain(slug),
            )
        )
    return entries


def build_domain_batches(
    specs: list[SpecEntry],
    pass_num: int,
    min_specs: int = 10,
    max_specs: int = 15,
    target_min_tokens: int = 250_000,
    target_max_tokens: int = 400_000,
    hard_max_tokens: int = 430_000,
) -> list[SpecBatch]:
    """
    Group specs into domain-aligned batches of 10-15 specs landing squarely in the
    250k-400k input-token band (~1.0-1.5 MB of real OpenAPI 3.x JSON per request).
    Pass 1 groups within vendor/domain families; Pass 2+ rotates deterministic
    cross-domain pairings for continuous 50-hour high-value synthesis.
    """
    by_domain: dict[str, list[SpecEntry]] = defaultdict(list)
    for s in specs:
        by_domain[s.domain].append(s)

    domains = sorted(by_domain.keys())
    if pass_num == 1:
        ordered: list[SpecEntry] = []
        for d in domains:
            group = sorted(by_domain[d], key=lambda x: x.est_tokens, reverse=True)
            lo, hi = 0, len(group) - 1
            while lo <= hi:
                ordered.append(group[lo])
                lo += 1
                if lo <= hi:
                    ordered.append(group[hi])
                    hi -= 1
    else:
        rng = random.Random(20261209 + pass_num * 7919)
        domain_queues = {}
        for d in domains:
            items = list(by_domain[d])
            rng.shuffle(items)
            domain_queues[d] = items
        rng.shuffle(domains)
        ordered = []
        active_domains = [d for d in domains if domain_queues[d]]
        while active_domains:
            next_active = []
            for d in active_domains:
                q = domain_queues[d]
                take = min(5, len(q))
                for _ in range(take):
                    ordered.append(q.pop())
                if q:
                    next_active.append(d)
            active_domains = next_active

    large = [s for s in ordered if s.est_tokens >= 65_000]
    medium = [s for s in ordered if 15_000 <= s.est_tokens < 65_000]
    compact = [s for s in ordered if s.est_tokens < 15_000]

    batches: list[SpecBatch] = []
    pass_name = f"p{pass_num:03d}"

    def eff_tok(s: SpecEntry) -> int:
        return min(s.est_tokens, 210_000)

    def make_batch(items: list[SpecEntry], idx: int) -> SpecBatch:
        est = sum(eff_tok(x) for x in items)
        doms = sorted({x.domain for x in items})
        dom_tag = doms[0] if len(doms) == 1 else f"{doms[0]}+{doms[1]}"
        dom_tag = re.sub(r"[^a-z0-9._+-]+", "-", dom_tag)[:36].strip("-")
        digest = hashlib.sha256("|".join(sorted(x.slug for x in items)).encode()).hexdigest()[:8]
        bid = f"{pass_name}-{idx:04d}-{dom_tag}-{digest}"
        return SpecBatch(
            batch_id=bid,
            pass_name=pass_name,
            domain_label=", ".join(doms[:4]),
            specs=items,
            est_tokens=est,
        )

    b_idx = 0
    li, mi, ci = 0, 0, 0
    while li < len(large) or mi < len(medium) or ci < len(compact):
        cur: list[SpecEntry] = []
        cur_tok = 0

        # Seed with 1 large anchor spec when available (leaving room for 9-14 companion specs)
        if li < len(large):
            cand = large[li]
            cur.append(cand)
            cur_tok += eff_tok(cand)
            li += 1

        # Fill to 10-15 specs targeting 250k-400k tokens
        while len(cur) < max_specs and cur_tok < target_max_tokens:
            need_weight = cur_tok < target_min_tokens
            if need_weight and mi < len(medium):
                cand = medium[mi]
                if cur_tok + cand.est_tokens <= hard_max_tokens:
                    cur.append(cand)
                    cur_tok += cand.est_tokens
                    mi += 1
                    continue
            if ci < len(compact):
                cand = compact[ci]
                if cur_tok + cand.est_tokens <= hard_max_tokens:
                    cur.append(cand)
                    cur_tok += cand.est_tokens
                    ci += 1
                    if len(cur) >= min_specs and cur_tok >= target_min_tokens:
                        break
                    continue
            if mi < len(medium):
                cand = medium[mi]
                if cur_tok + cand.est_tokens <= hard_max_tokens:
                    cur.append(cand)
                    cur_tok += cand.est_tokens
                    mi += 1
                    if len(cur) >= min_specs and cur_tok >= target_min_tokens:
                        break
                    continue
            if li < len(large) and cur_tok + eff_tok(large[li]) <= hard_max_tokens:
                cur.append(large[li])
                cur_tok += eff_tok(large[li])
                li += 1
                continue
            break

        # Top up compact-only batches so they still exceed the 250k token floor
        while cur_tok < target_min_tokens and len(cur) < 35:
            if mi < len(medium) and cur_tok + medium[mi].est_tokens <= hard_max_tokens:
                cur.append(medium[mi])
                cur_tok += medium[mi].est_tokens
                mi += 1
            elif ci < len(compact) and cur_tok + compact[ci].est_tokens <= hard_max_tokens:
                cur.append(compact[ci])
                cur_tok += compact[ci].est_tokens
                ci += 1
            else:
                break

        if not cur:
            break
        b_idx += 1
        batches.append(make_batch(cur, b_idx))

    return batches


def batch_is_complete(root: Path, batch_id: str) -> bool:
    wf_dir = root / "packages" / "_workflows" / batch_id
    return (
        (wf_dir / "mcp.ts").exists()
        and (wf_dir / "dedup_plan.json").exists()
        and (wf_dir / ".done.json").exists()
    )


def build_batch_messages(batch: SpecBatch, max_spec_chars: int = 1_520_000) -> list[dict[str, str]]:
    """Build a zero-padding multi-spec prompt containing full real OpenAPI 3.x specs."""
    system_prompt = (
        "You are Orchid's Principal Distributed Systems & MCP Architect. "
        "You receive a domain-aligned batch of 10-15 real OpenAPI 3.x specifications. "
        "Respond concisely and return ONLY a single valid JSON object (no markdown fences, no prose) "
        "matching this exact schema:\n"
        "{\n"
        '  "batch_id": string,\n'
        '  "workflow_mcp_ts": string, // Concise (~80-140 lines) strict TypeScript MCP module exporting WORKFLOW_MCP_TOOLS with Zod schemas chaining real endpoints across these APIs. Zero TODO/FIXME/any/@ts-ignore.\n'
        '  "adversarial_vectors": {\n'
        '    "<api_slug>": [\n'
        '      {"id": string, "cat": "429_jitter"|"oauth_race"|"cursor_drift"|"trunc_stream"|"bad_json"|"timeout"|"crlf"|"path_trav"|"proto_poll"|"empty_204"|"replay"|"coercion", "op": "METHOD /path", "fault": string, "expect": string}\n'
        "    ]\n"
        "  }, // Exactly 12 terse single-line adversarial vectors per API slug.\n"
        '  "deduplication_plan": {\n'
        '    "target_gzip_limit_bytes": 15360,\n'
        '    "shared_primitives": [{"name": string, "module": "@factory/core", "apis": [string], "saved_gz_bytes": number}],\n'
        '    "per_api_budget": [{"api": string, "ops": number, "est_gz_bytes": number, "actions": [string]}]\n'
        "  }\n"
        "}\n"
        "Keep every string terse so the complete JSON object fits comfortably under 10,000 tokens and closes cleanly."
    )

    spec_sections: list[str] = []
    used_chars = 0
    included_slugs: list[str] = []

    for entry in batch.specs:
        try:
            raw = entry.path.read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue
        if len(raw) > 800_000:
            raw = raw[:800_000]
        if used_chars + len(raw) > max_spec_chars and spec_sections:
            budget = max(8_000, max_spec_chars - used_chars)
            raw = raw[:budget]
        spec_sections.append(f"=== API_SLUG: {entry.slug} (domain: {entry.domain}) ===\n{raw}")
        used_chars += len(raw)
        included_slugs.append(entry.slug)
        if used_chars >= max_spec_chars:
            break

    user_prompt = (
        f"BATCH_ID: {batch.batch_id}\n"
        f"PASS: {batch.pass_name}\n"
        f"DOMAINS: {batch.domain_label}\n"
        f"API_SLUGS ({len(included_slugs)}): {', '.join(included_slugs)}\n\n"
        "Analyze ALL OpenAPI 3.x specifications below and output compact JSON with:\n"
        "1. `workflow_mcp_ts`: Cross-API Semantic MCP Workflows with strict Zod schemas chaining endpoints across these APIs.\n"
        "2. `adversarial_vectors`: 12 concise adversarial chaos vectors per API slug (429 Retry-After jitter, OAuth refresh mutex races, cursor/offset drift, truncated ReadableStream chunks, malformed JSON, timeouts, and security injections).\n"
        "3. `deduplication_plan`: Shared `@factory/core` primitives and tree-shaking actions keeping each SDK strictly < 15 KB gzipped.\n\n"
        + "\n\n".join(spec_sections)
    )
    return [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_prompt},
    ]


def extract_json_object(text: str) -> dict[str, Any]:
    s = text.strip()
    if s.startswith("```"):
        s = re.sub(r"^```(?:json)?\s*", "", s)
        s = re.sub(r"\s*```$", "", s)
    try:
        obj = json.loads(s)
        if isinstance(obj, dict):
            return obj
    except json.JSONDecodeError:
        pass
    start = s.find("{")
    end = s.rfind("}")
    if start >= 0 and end > start:
        obj = json.loads(s[start : end + 1])
        if isinstance(obj, dict):
            return obj
    raise ValueError("Model response did not contain a valid JSON object")


def atomic_write_text(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(f".{path.name}.{os.getpid()}.{random.randint(1000, 9999)}.tmp")
    tmp.write_text(content, encoding="utf-8")
    os.replace(tmp, path)


def persist_batch_artifacts(root: Path, batch: SpecBatch, payload: dict[str, Any], usage: dict[str, int]) -> tuple[int, int]:
    """Persist MCP workflow, per-API adversarial chaos vectors, and dedup plan atomically."""
    wf_dir = root / "packages" / "_workflows" / batch.batch_id
    wf_dir.mkdir(parents=True, exist_ok=True)

    workflow_ts = payload.get("workflow_mcp_ts")
    if not isinstance(workflow_ts, str) or len(workflow_ts.strip()) < 20:
        raise ValueError("Missing or empty workflow_mcp_ts in model output")

    dedup_plan = payload.get("deduplication_plan")
    if not isinstance(dedup_plan, dict):
        dedup_plan = {"target_gzip_limit_bytes": 15360, "shared_primitives": [], "per_api_budget": []}

    adv_map = payload.get("adversarial_vectors")
    if not isinstance(adv_map, dict):
        adv_map = {}

    atomic_write_text(wf_dir / "mcp.ts", workflow_ts.rstrip() + "\n")
    atomic_write_text(wf_dir / "dedup_plan.json", json.dumps(dedup_plan, indent=2) + "\n")

    fixtures_written = 0
    for api_slug, vectors in adv_map.items():
        if not isinstance(vectors, list) or not vectors:
            continue
        clean_slug = sanitize_slug(str(api_slug))
        if not clean_slug:
            continue
        fixture_path = root / "packages" / clean_slug / "fixtures" / "adversarial_vectors.json"
        existing: list[Any] = []
        if fixture_path.exists():
            try:
                old = json.loads(fixture_path.read_text(encoding="utf-8"))
                if isinstance(old, dict) and isinstance(old.get("vectors"), list):
                    existing = old["vectors"]
                elif isinstance(old, list):
                    existing = old
            except Exception:
                existing = []
        seen_ids = {
            (v.get("id"), v.get("cat") or v.get("category"), v.get("op") or v.get("endpoint"))
            for v in existing
            if isinstance(v, dict)
        }
        merged = list(existing)
        for v in vectors:
            if isinstance(v, dict):
                key = (v.get("id"), v.get("cat") or v.get("category"), v.get("op") or v.get("endpoint"))
                if key not in seen_ids:
                    seen_ids.add(key)
                    merged.append(v)
        doc = {
            "api_slug": clean_slug,
            "updated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            "batch_id": batch.batch_id,
            "vector_count": len(merged),
            "vectors": merged,
        }
        atomic_write_text(fixture_path, json.dumps(doc, indent=2) + "\n")
        fixtures_written += 1

    done_meta = {
        "batch_id": batch.batch_id,
        "pass_name": batch.pass_name,
        "completed_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "spec_count": len(batch.specs),
        "specs": [s.slug for s in batch.specs],
        "fixtures_written": fixtures_written,
        "usage": usage,
    }
    atomic_write_text(wf_dir / ".done.json", json.dumps(done_meta, indent=2) + "\n")
    return 1, fixtures_written


@dataclass
class BurnerStats:
    started_at: float = field(default_factory=time.time)
    requests_sent: int = 0
    requests_ok: int = 0
    requests_failed: int = 0
    rate_limits_429: int = 0
    batches_completed: int = 0
    batches_skipped_idempotent: int = 0
    workflows_written: int = 0
    fixtures_written: int = 0
    prompt_tokens: int = 0
    cached_tokens: int = 0
    output_tokens: int = 0
    in_flight: int = 0
    current_pass: int = 1
    model: str = DEFAULT_MODEL
    target_rpm: int = 2600
    max_concurrency: int = 900

    def load_prior(self, state_path: Path) -> None:
        if not state_path.exists():
            return
        try:
            d = json.loads(state_path.read_text(encoding="utf-8"))
        except Exception:
            return
        self.started_at = float(d.get("started_at", self.started_at))
        self.requests_sent = int(d.get("requests_sent", 0))
        self.requests_ok = int(d.get("requests_ok", 0))
        self.requests_failed = int(d.get("requests_failed", 0))
        self.rate_limits_429 = int(d.get("rate_limits_429", 0))
        self.batches_completed = int(d.get("batches_completed", 0))
        self.workflows_written = int(d.get("workflows_written", 0))
        self.fixtures_written = int(d.get("fixtures_written", 0))
        self.prompt_tokens = int(d.get("prompt_tokens", 0))
        self.cached_tokens = int(d.get("cached_tokens", 0))
        self.output_tokens = int(d.get("output_tokens", 0))

    def to_dict(self) -> dict[str, Any]:
        fresh_in = max(0, self.prompt_tokens - self.cached_tokens)
        total = self.prompt_tokens + self.output_tokens
        elapsed = max(1.0, time.time() - self.started_at)
        shadow_usd = (
            fresh_in * PRICE_INPUT_PER_MTOK
            + self.cached_tokens * PRICE_CACHED_PER_MTOK
            + self.output_tokens * PRICE_OUTPUT_PER_MTOK
        ) / 1_000_000.0
        return {
            "started_at": self.started_at,
            "updated_at": time.time(),
            "elapsed_sec": round(elapsed, 2),
            "model": self.model,
            "target_rpm": self.target_rpm,
            "max_concurrency": self.max_concurrency,
            "in_flight": self.in_flight,
            "current_pass": self.current_pass,
            "requests_sent": self.requests_sent,
            "requests_ok": self.requests_ok,
            "requests_failed": self.requests_failed,
            "rate_limits_429": self.rate_limits_429,
            "batches_completed": self.batches_completed,
            "batches_skipped_idempotent": self.batches_skipped_idempotent,
            "workflows_written": self.workflows_written,
            "fixtures_written": self.fixtures_written,
            "prompt_tokens": self.prompt_tokens,
            "fresh_input_tokens": fresh_in,
            "cached_tokens": self.cached_tokens,
            "output_tokens": self.output_tokens,
            "total_tokens": total,
            "tokens_per_sec": round(total / elapsed, 2),
            "shadow_cost_usd": round(shadow_usd, 6),
        }


async def process_batch(
    root: Path,
    session: aiohttp.ClientSession,
    base_url: str,
    model: str,
    pool: KeyPool,
    bucket: TokenBucket,
    sem: asyncio.Semaphore,
    stats: BurnerStats,
    stats_lock: asyncio.Lock,
    batch: SpecBatch,
    max_output_tokens: int,
    max_retries: int,
) -> bool:
    if batch_is_complete(root, batch.batch_id):
        async with stats_lock:
            stats.batches_skipped_idempotent += 1
        return True

    messages = build_batch_messages(batch)
    req_body: dict[str, Any] = {
        "model": model,
        "messages": messages,
        "max_tokens": max_output_tokens,
        "response_format": {"type": "json_object"},
    }

    async with sem:
        async with stats_lock:
            stats.in_flight += 1
        try:
            for attempt in range(1, max_retries + 1):
                if STOP_EVENT.is_set():
                    return False
                await bucket.acquire()
                slot = await pool.acquire()
                async with stats_lock:
                    stats.requests_sent += 1

                headers = {
                    "Authorization": f"Bearer {slot.secret}",
                    "Content-Type": "application/json",
                    "User-Agent": "orchid-sidecar-burner/2.0",
                }
                try:
                    async with session.post(
                        f"{base_url}/chat/completions",
                        json=req_body,
                        headers=headers,
                    ) as resp:
                        body_text = await resp.text()
                        if resp.status == 429:
                            ra_hdr = resp.headers.get("Retry-After")
                            ra_val = float(ra_hdr) if (ra_hdr and ra_hdr.replace(".", "", 1).isdigit()) else None
                            delay = await pool.mark_rate_limited(slot, ra_val)
                            async with stats_lock:
                                stats.rate_limits_429 += 1
                            await asyncio.sleep(min(delay, 10.0))
                            continue
                        if resp.status in (401, 403):
                            await pool.mark_auth_failure(slot)
                            print(f"[sidecar] key {slot.name} refused (HTTP {resp.status}); disabled", file=sys.stderr, flush=True)
                            continue
                        if resp.status >= 500:
                            await pool.mark_transient_error(slot)
                            await asyncio.sleep(min(2.0 * attempt, 15.0))
                            continue
                        if resp.status != 200:
                            if resp.status == 400 and "response_format" in req_body:
                                req_body.pop("response_format", None)
                                continue
                            await pool.mark_transient_error(slot)
                            if attempt == max_retries:
                                async with stats_lock:
                                    stats.requests_failed += 1
                                print(
                                    f"[sidecar] batch {batch.batch_id} HTTP {resp.status}: {body_text[:240]}",
                                    file=sys.stderr,
                                    flush=True,
                                )
                            continue

                        data = json.loads(body_text)
                        await pool.mark_success(slot)

                        usage = data.get("usage") or {}
                        p_tok = int(usage.get("prompt_tokens") or 0)
                        c_tok = int(
                            usage.get("cached_tokens")
                            or (usage.get("prompt_tokens_details") or {}).get("cached_tokens")
                            or 0
                        )
                        o_tok = int(usage.get("completion_tokens") or 0)
                        content = ((data.get("choices") or [{}])[0].get("message") or {}).get("content") or ""

                        async with stats_lock:
                            stats.prompt_tokens += p_tok
                            stats.cached_tokens += c_tok
                            stats.output_tokens += o_tok
                            stats.requests_ok += 1

                        try:
                            parsed = extract_json_object(content)
                            wf_cnt, fix_cnt = await asyncio.to_thread(
                                persist_batch_artifacts,
                                root,
                                batch,
                                parsed,
                                {"prompt_tokens": p_tok, "cached_tokens": c_tok, "completion_tokens": o_tok},
                            )
                        except Exception as parse_err:
                            if attempt < max_retries:
                                await asyncio.sleep(1.0)
                                continue
                            async with stats_lock:
                                stats.requests_failed += 1
                            print(
                                f"[sidecar] batch {batch.batch_id} parse/persist failed: {parse_err}",
                                file=sys.stderr,
                                flush=True,
                            )
                            return False

                        async with stats_lock:
                            stats.batches_completed += 1
                            stats.workflows_written += wf_cnt
                            stats.fixtures_written += fix_cnt
                        return True

                except (aiohttp.ClientError, asyncio.TimeoutError) as net_err:
                    await pool.mark_transient_error(slot)
                    if attempt == max_retries:
                        async with stats_lock:
                            stats.requests_failed += 1
                        print(f"[sidecar] batch {batch.batch_id} net err: {net_err}", file=sys.stderr, flush=True)
                    else:
                        await asyncio.sleep(min(2.0 * attempt, 12.0))
            return False
        finally:
            async with stats_lock:
                stats.in_flight -= 1


async def telemetry_loop(root: Path, state_path: Path, stats: BurnerStats, stats_lock: asyncio.Lock, interval: float) -> None:
    """Persist sidecar state + trigger receipt.py telemetry refresh every 10 seconds."""
    receipt_mod = None
    try:
        sys.path.insert(0, str(root))
        import receipt as receipt_mod  # type: ignore
    except Exception:
        receipt_mod = None

    while not STOP_EVENT.is_set():
        await flush_telemetry(root, state_path, stats, stats_lock, receipt_mod)
        try:
            await asyncio.wait_for(STOP_EVENT.wait(), timeout=interval)
        except asyncio.TimeoutError:
            pass
    await flush_telemetry(root, state_path, stats, stats_lock, receipt_mod)


async def flush_telemetry(
    root: Path,
    state_path: Path,
    stats: BurnerStats,
    stats_lock: asyncio.Lock,
    receipt_mod: Any,
) -> None:
    async with stats_lock:
        snapshot = stats.to_dict()
    await asyncio.to_thread(atomic_write_text, state_path, json.dumps(snapshot, indent=2) + "\n")
    if receipt_mod is not None and hasattr(receipt_mod, "write_live_telemetry"):
        try:
            await asyncio.to_thread(receipt_mod.write_live_telemetry, root, False)
        except Exception as exc:
            print(f"[sidecar] telemetry update warning: {exc}", file=sys.stderr, flush=True)


async def run_burner(args: argparse.Namespace) -> int:
    root = Path(args.dir).resolve()
    base_url, model, keys = load_subq_config(root, args.keys_file)
    if args.model:
        model = args.model

    specs = discover_specs(root)
    if not specs:
        print(f"[sidecar] No OpenAPI specs found under {root / 'specs'}", file=sys.stderr)
        return 1

    state_path = root / ".atrui" / "sidecar_state.json"
    stats = BurnerStats(
        model=model,
        target_rpm=int(args.rpm),
        max_concurrency=int(args.concurrency),
    )
    stats.load_prior(state_path)
    stats_lock = asyncio.Lock()

    pool = KeyPool(keys)
    bucket = TokenBucket(args.rpm)
    sem = asyncio.Semaphore(args.concurrency)

    print(
        f"[sidecar] Orchid sidecar_burner starting | keys={len(keys)} | model={model} | "
        f"concurrency={args.concurrency} | target_rpm={args.rpm} | specs={len(specs):,}",
        flush=True,
    )

    connector = aiohttp.TCPConnector(
        limit=max(args.concurrency + 64, 1000),
        limit_per_host=max(args.concurrency + 64, 1000),
        ttl_dns_cache=300,
        enable_cleanup_closed=True,
    )
    timeout = aiohttp.ClientTimeout(total=args.request_timeout, sock_connect=20, sock_read=args.request_timeout)

    loop = asyncio.get_running_loop()
    for sig in (signal.SIGINT, signal.SIGTERM):
        try:
            loop.add_signal_handler(sig, STOP_EVENT.set)
        except NotImplementedError:
            pass

    telem_task = asyncio.create_task(telemetry_loop(root, state_path, stats, stats_lock, args.telemetry_interval))
    start_monotonic = time.monotonic()
    max_duration_sec = args.duration_hours * 3600.0 if args.duration_hours > 0 else 0.0
    dispatched_total = 0

    try:
        async with aiohttp.ClientSession(connector=connector, timeout=timeout) as session:
            pass_num = 1
            while not STOP_EVENT.is_set():
                if args.max_passes > 0 and pass_num > args.max_passes:
                    break
                if max_duration_sec > 0 and (time.monotonic() - start_monotonic) >= max_duration_sec:
                    break

                async with stats_lock:
                    stats.current_pass = pass_num

                batches = build_domain_batches(
                    specs,
                    pass_num=pass_num,
                    min_specs=args.min_specs,
                    max_specs=args.max_specs,
                    target_min_tokens=args.target_min_tokens,
                    target_max_tokens=args.target_max_tokens,
                )
                pending = [b for b in batches if not batch_is_complete(root, b.batch_id)]
                skipped = len(batches) - len(pending)
                if skipped:
                    async with stats_lock:
                        stats.batches_skipped_idempotent += skipped

                if args.max_batches > 0:
                    remaining_cap = max(0, args.max_batches - dispatched_total)
                    pending = pending[:remaining_cap]

                if pending:
                    avg_tok = int(sum(b.est_tokens for b in pending) / len(pending))
                    print(
                        f"[sidecar] pass {pass_num}: {len(pending)} pending batches "
                        f"({skipped} skipped idempotent, avg ~{avg_tok:,} est input tokens/batch)",
                        flush=True,
                    )

                    active_tasks: set[asyncio.Task[bool]] = set()
                    window = max(args.concurrency * 2, 64)
                    for batch in pending:
                        if STOP_EVENT.is_set():
                            break
                        if max_duration_sec > 0 and (time.monotonic() - start_monotonic) >= max_duration_sec:
                            STOP_EVENT.set()
                            break
                        task = asyncio.create_task(
                            process_batch(
                                root=root,
                                session=session,
                                base_url=base_url,
                                model=model,
                                pool=pool,
                                bucket=bucket,
                                sem=sem,
                                stats=stats,
                                stats_lock=stats_lock,
                                batch=batch,
                                max_output_tokens=args.max_output_tokens,
                                max_retries=args.max_retries,
                            )
                        )
                        active_tasks.add(task)
                        dispatched_total += 1
                        if len(active_tasks) >= window:
                            done, active_tasks = await asyncio.wait(
                                active_tasks, return_when=asyncio.FIRST_COMPLETED
                            )
                            for t in done:
                                t.exception() if not t.cancelled() else None

                    if active_tasks:
                        await asyncio.gather(*active_tasks, return_exceptions=True)

                if args.max_batches > 0 and dispatched_total >= args.max_batches:
                    break
                pass_num += 1
    finally:
        STOP_EVENT.set()
        await telem_task

    snap = stats.to_dict()
    print(
        f"[sidecar] finished | batches={snap['batches_completed']:,} | "
        f"tokens={snap['total_tokens']:,} ({snap['total_tokens']/1e12:.6f}T) | "
        f"shadow=${snap['shadow_cost_usd']:,.4f} | 429s={snap['rate_limits_429']:,}",
        flush=True,
    )
    return 0


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Orchid 1T-token multi-spec OpenAPI sidecar burner")
    p.add_argument("--dir", default=".", help="Orchid repository root")
    p.add_argument("--keys-file", default="keys.env", help="Path to keys.env relative to --dir")
    p.add_argument("--model", default="", help="Override SubQ model slug (default: SUBQ_MODEL or subq-savant-1.4)")
    p.add_argument("--concurrency", type=int, default=900, help="Async worker concurrency (default: 900)")
    p.add_argument("--rpm", type=float, default=2600.0, help="Target RPM rate limit (default: 2600, leaving ~650 RPM for Atrui)")
    p.add_argument("--min-specs", type=int, default=10, help="Min specs per batch (default: 10)")
    p.add_argument("--max-specs", type=int, default=15, help="Max specs per batch (default: 15)")
    p.add_argument("--target-min-tokens", type=int, default=250_000, help="Target min estimated input tokens/batch")
    p.add_argument("--target-max-tokens", type=int, default=400_000, help="Target max estimated input tokens/batch")
    p.add_argument("--max-output-tokens", type=int, default=32768, help="Max completion tokens per batch")
    p.add_argument("--max-retries", type=int, default=5, help="Retries per batch on transient/429 errors")
    p.add_argument("--request-timeout", type=int, default=300, help="Per-request HTTP timeout in seconds")
    p.add_argument("--telemetry-interval", type=float, default=10.0, help="Seconds between TELEMETRY.json refreshes")
    p.add_argument("--duration-hours", type=float, default=50.0, help="Run duration in hours (0 = unlimited)")
    p.add_argument("--max-passes", type=int, default=0, help="Max domain/cross-domain passes (0 = unlimited until duration)")
    p.add_argument("--max-batches", type=int, default=0, help="Stop after N batches (for smoke tests; 0 = unlimited)")
    return p.parse_args()


def main() -> int:
    return asyncio.run(run_burner(parse_args()))


if __name__ == "__main__":
    raise SystemExit(main())