#!/usr/bin/env python3
"""
sidecar_burner.py — High-context (~3.5M-token cached reference prefix) sidecar engine for Orchid.

Packs a shared, deterministic ~3.5M-token reference context into the system prompt
from 100% real repository artifacts (zero dummy padding):
  1. packages/core/ shared runtime primitives
  2. Top 20 gold-standard verified SDKs (src/client.ts, src/mcp.ts, test/*.test.ts)
  3. Recent verify_milestone.mjs failure patterns mined from .atrui/swarm.log & swarm/TASKS.jsonl
  4. ~120 real OpenAPI 3.x specs from specs/valid/

Each batch reuses the identical cached system prefix across workers so SubQ KV-cache
serves ~85-95% of prompt tokens at cached speed/pricing, while generating strictly
actionable disk artifacts:
  - fixtures/adversarial.jsonl (+ per-package fixtures/adversarial.jsonl & adversarial_vectors.json)
  - evals/<batch-id>.json & evals/<batch-id>.eval.ts (+ packages/_workflows/<batch-id>/mcp.ts)
  - audits/<batch-id>.md & audits/<batch-id>.json

Coexists cleanly with Atrui's 65-worker coding loop via --per-key-concurrency 4 and
watchdog.py's adaptive .atrui/sidecar_limit.json 429 traffic cop.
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

PRICE_INPUT_PER_MTOK = 0.10
PRICE_CACHED_PER_MTOK = 0.01
PRICE_OUTPUT_PER_MTOK = 0.50

DEFAULT_BASE_URL = "https://api.subq.ai/v1"
DEFAULT_MODEL = "subq-savant-1.4"

# Approximate JSON/TS bytes per token (~3.8 chars/token)
BYTES_PER_TOKEN = 3.8

STOP_EVENT = asyncio.Event()


def sanitize_slug(filename: str) -> str:
    stem = Path(filename).stem.lower()
    return re.sub(r"[^a-z0-9._-]+", "-", stem).strip("-.")


def extract_domain(slug: str) -> str:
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
    in_flight: int = 0
    keys_warmed: int = 0
    keys_total: int = 13
    requests: int = 0
    rate_limits: int = 0
    errors: int = 0
    disabled: bool = False
    cache_warmed: bool = False


class KeyPool:
    """Round-robin 13-key pool with strict per-key concurrency & adaptive 429 backoff."""

    def __init__(self, keys: list[tuple[str, str]], max_per_key: int = 4, limit_file: Path | None = None, skip_warmup: bool = False) -> None:
        self.slots = [KeySlot(name=n, secret=s) for n, s in keys]
        self.max_per_key = max(1, max_per_key)
        self.limit_file = limit_file
        self._cursor = 0
        self._lock = asyncio.Lock()
        self._last_limit_check = 0.0
        self._effective_per_key = self.max_per_key
        self.skip_warmup = skip_warmup

    def _current_per_key_limit(self) -> int:
        now = time.monotonic()
        if self.limit_file is not None and (now - self._last_limit_check) >= 2.0:
            self._last_limit_check = now
            try:
                if self.limit_file.exists():
                    d = json.loads(self.limit_file.read_text(encoding="utf-8"))
                    val = int(d.get("per_key_concurrency", self.max_per_key))
                    reason = str(d.get("reason", ""))
                    if val <= 2 or "429" in reason:
                        self._effective_per_key = max(0, min(self.max_per_key, val))
                    else:
                        self._effective_per_key = self.max_per_key
            except Exception:
                pass
        return self._effective_per_key

    async def acquire(self) -> KeySlot:
        while not STOP_EVENT.is_set():
            wait_sec = 0.25
            async with self._lock:
                limit = self._current_per_key_limit()
                if limit <= 0:
                    wait_sec = 1.0
                else:
                    now = time.monotonic()
                    n = len(self.slots)
                    active = [s for s in self.slots if not s.disabled]
                    if not active:
                        raise RuntimeError("All API keys have been disabled (401/403)")
                    best: tuple[int, int, KeySlot] | None = None
                    for offset in range(n):
                        idx = (self._cursor + offset) % n
                        slot = self.slots[idx]
                        if slot.disabled or slot.cooldown_until > now:
                            continue
                        eff_limit = limit if (self.skip_warmup or slot.cache_warmed) else min(1, limit)
                        if slot.in_flight < eff_limit:
                            cand = (slot.in_flight, offset, slot)
                            if best is None or cand[:2] < best[:2]:
                                best = cand
                    if best is not None:
                        slot = best[2]
                        self._cursor = (self.slots.index(slot) + 1) % n
                        slot.in_flight += 1
                        slot.requests += 1
                        return slot
                    ready_busy = any(s.cooldown_until <= now for s in active)
                    if ready_busy:
                        wait_sec = 0.25
                    else:
                        soonest = min(s.cooldown_until for s in active)
                        wait_sec = max(0.15, min(soonest - now, 5.0))
            await asyncio.sleep(wait_sec)
        raise asyncio.CancelledError("Stop requested")

    async def release(self, slot: KeySlot) -> None:
        async with self._lock:
            slot.in_flight = max(0, slot.in_flight - 1)

    async def mark_success(self, slot: KeySlot) -> None:
        async with self._lock:
            slot.cache_warmed = True
            slot.backoff_sec = max(4.0, slot.backoff_sec * 0.6)

    async def mark_rate_limited(self, slot: KeySlot, retry_after: float | None = None, min_delay: float = 4.0) -> float:
        async with self._lock:
            slot.rate_limits += 1
            jitter = random.uniform(0.8, 3.0)
            base_delay = retry_after if (retry_after and retry_after > 0) else max(min_delay, slot.backoff_sec)
            delay = min(120.0, base_delay + jitter)
            slot.cooldown_until = time.monotonic() + delay
            slot.backoff_sec = min(120.0, max(slot.backoff_sec * 1.6, base_delay))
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


@dataclass
class ReferenceContext:
    """Cached shared ~3.5M-token system context built from real Orchid artifacts."""
    system_prompt: str
    est_tokens: int
    byte_len: int
    core_files: int
    gold_sdks: list[str]
    spec_slugs: list[str]
    failure_patterns: int
    target_tokens: int
    fingerprint: str


@dataclass
class SpecBatch:
    batch_id: str
    domain: str
    pass_name: str
    specs: list[SpecEntry]
    est_tokens: int


def discover_specs(root: Path) -> list[SpecEntry]:
    specs_dir = root / "specs" / "valid"
    if not specs_dir.exists():
        return []
    entries: list[SpecEntry] = []
    for p in sorted(specs_dir.glob("*.json")):
        try:
            sz = p.stat().st_size
        except OSError:
            continue
        if sz <= 0:
            continue
        slug = sanitize_slug(p.name)
        if not slug:
            continue
        est_tok = max(200, int(sz / BYTES_PER_TOKEN))
        entries.append(SpecEntry(slug=slug, path=p, size_bytes=sz, est_tokens=est_tok))
    return entries


def collect_failure_patterns(root: Path, max_patterns: int = 80, max_chars: int = 120_000) -> list[str]:
    """Mine real recent verify_milestone.mjs / tsc / bun test / anti-slop failure patterns."""
    patterns: list[str] = []
    seen: set[str] = set()

    swarm_log = root / ".atrui" / "swarm.log"
    if swarm_log.exists():
        try:
            # Read tail ~2 MB for recent failures
            sz = swarm_log.stat().st_size
            with swarm_log.open("rb") as f:
                if sz > 2_000_000:
                    f.seek(sz - 2_000_000)
                tail_text = f.read().decode("utf-8", errors="ignore")
            for line in reversed(tail_text.splitlines()):
                low = line.lower()
                if any(k in low for k in (
                    "verify_milestone", "blocked", "anti-slop", "parity", "gzipped",
                    "tsc --noemit", "bun test", "failed", "missing", "error:"
                )):
                    cleaned = re.sub(r"\s+", " ", line.strip())[:400]
                    sig = cleaned[-120:]
                    if cleaned and sig not in seen:
                        seen.add(sig)
                        patterns.append(cleaned)
                        if len(patterns) >= max_patterns // 2:
                            break
        except OSError:
            pass

    tasks_path = root / "swarm" / "TASKS.jsonl"
    if tasks_path.exists():
        try:
            for line in tasks_path.read_text(encoding="utf-8", errors="ignore").splitlines():
                if '"blocked"' not in line and '"last_error"' not in line and '"error"' not in line:
                    continue
                try:
                    t = json.loads(line)
                except Exception:
                    continue
                err = t.get("last_error") or t.get("error") or t.get("block_reason") or ""
                if err:
                    entry = f"[{t.get('id', '?')}] {str(err).strip()[:350]}"
                    sig = entry[-120:]
                    if sig not in seen:
                        seen.add(sig)
                        patterns.append(entry)
                        if len(patterns) >= max_patterns:
                            break
        except OSError:
            pass

    # Always include the exact verify_milestone.mjs gate rules directly from scripts/verify_milestone.mjs
    vm_path = root / "scripts" / "verify_milestone.mjs"
    if vm_path.exists():
        try:
            vm_src = vm_path.read_text(encoding="utf-8", errors="ignore")[:30_000]
            patterns.insert(0, "=== LIVE scripts/verify_milestone.mjs GATE SOURCE ===\n" + vm_src)
        except OSError:
            pass

    out: list[str] = []
    total = 0
    for p in patterns:
        if total + len(p) > max_chars:
            break
        out.append(p)
        total += len(p)
    return out


def collect_gold_standard_sdks(root: Path, top_n: int = 20, max_chars: int = 1_600_000) -> tuple[list[str], str]:
    """Select top N verified, rich, zero-slop promoted SDK packages from packages/."""
    pkgs_dir = root / "packages"
    if not pkgs_dir.exists():
        return [], ""

    cache_path = root / ".atrui" / "bundle_cache.json"
    cache: dict[str, Any] = {}
    if cache_path.exists():
        try:
            cache = json.loads(cache_path.read_text(encoding="utf-8"))
        except Exception:
            cache = {}

    candidates: list[tuple[int, str, Path]] = []
    for pkg in pkgs_dir.iterdir():
        if not pkg.is_dir() or pkg.name in ("core", "_workflows") or pkg.name.startswith("."):
            continue
        c_meta = cache.get(pkg.name)
        if c_meta:
            if c_meta.get("has_slop") or not (0 < int(c_meta.get("gzip_bytes", 0)) < 15360):
                continue
        client = pkg / "src" / "client.ts"
        mcp = pkg / "src" / "mcp.ts"
        test_dir = pkg / "test"
        if not (client.exists() and mcp.exists() and test_dir.exists()):
            continue
        try:
            score = client.stat().st_size + mcp.stat().st_size
            # Bonus if package already has redteam or chaos tests
            if (test_dir / "redteam.test.ts").exists():
                score += 20_000
            candidates.append((score, pkg.name, pkg))
        except OSError:
            continue

    candidates.sort(key=lambda x: x[0], reverse=True)
    selected_names: list[str] = []
    chunks: list[str] = []
    used_chars = 0

    for _score, name, pkg in candidates[: top_n * 2]:
        if len(selected_names) >= top_n or used_chars >= max_chars:
            break
        pkg_parts = [f"\n### GOLD_SDK: packages/{name} ###"]
        for rel in ("src/client.ts", "src/mcp.ts", "src/index.ts"):
            fp = pkg / rel
            if fp.exists():
                pkg_parts.append(f"--- {name}/{rel} ---\n" + fp.read_text(encoding="utf-8", errors="ignore"))
        for tf in sorted((pkg / "test").glob("*.test.ts"))[:2]:
            pkg_parts.append(f"--- {name}/test/{tf.name} ---\n" + tf.read_text(encoding="utf-8", errors="ignore"))
        block = "\n".join(pkg_parts)
        if used_chars + len(block) > max_chars and selected_names:
            continue
        chunks.append(block[: max_chars - used_chars])
        used_chars += min(len(block), max_chars - used_chars)
        selected_names.append(name)

    return selected_names, "\n".join(chunks)


def build_reference_context(
    root: Path,
    specs: list[SpecEntry],
    target_tokens: int = 3_500_000,
    target_spec_count: int = 120,
    pass_num: int = 1,
) -> ReferenceContext:
    """
    Build a deterministic ~3.5M-token cached system reference context from:
      1. packages/core/
      2. Top 20 gold-standard verified SDKs
      3. Recent verify_milestone.mjs failure patterns + verifier source
      4. ~120 real OpenAPI 3.x specs rotated per pass to fill the exact reference budget
    """
    target_chars = max(500_000, int(target_tokens * BYTES_PER_TOKEN))

    header = (
        "You are Orchid's principal TypeScript SDK, MCP security auditor, and adversarial test engineer.\n"
        "You are operating with a cached ~3.5M-token Orchid monorepo reference context containing:\n"
        "  (A) packages/core/ shared zero-dep runtime primitives\n"
        "  (B) Top 20 gold-standard verified SDKs + MCP servers + tests\n"
        "  (C) Live scripts/verify_milestone.mjs gate source and recent failure patterns\n"
        "  (D) ~120 validated OpenAPI 3.x specifications from specs/valid/\n\n"
        "STRICT OUTPUT CONTRACT: Return ONLY a valid JSON object matching the schema in the user message. "
        "Zero placeholders, zero TODO/FIXME, zero `any`, zero markdown fences around the JSON. "
        "Every generated adversarial JSONL vector, cross-API eval case, and security audit finding must reference "
        "real endpoints, schemas, headers, and failure modes present in the reference context and batch specs.\n"
    )

    sections: list[str] = [header]
    used_chars = len(header)

    # 1. packages/core/
    core_files = 0
    core_dir = root / "packages" / "core"
    if core_dir.exists():
        core_parts = ["\n=== SECTION A: packages/core/ SHARED RUNTIME ==="]
        for fp in sorted(core_dir.rglob("*.ts")):
            if "node_modules" in fp.parts:
                continue
            rel = fp.relative_to(root)
            core_parts.append(f"--- {rel} ---\n" + fp.read_text(encoding="utf-8", errors="ignore"))
            core_files += 1
        core_blob = "\n".join(core_parts)
        sections.append(core_blob)
        used_chars += len(core_blob)

    # 2. Top 20 gold-standard verified SDKs (cap ~18% of total budget)
    sdk_budget = min(2_750_000, int(target_chars * 0.20))
    gold_names, gold_blob = collect_gold_standard_sdks(root, top_n=20, max_chars=sdk_budget)
    if gold_blob:
        sec_b = "\n=== SECTION B: TOP 20 GOLD-STANDARD VERIFIED SDKS ===\n" + gold_blob
        sections.append(sec_b)
        used_chars += len(sec_b)

    # 3. Recent verify_milestone.mjs failure patterns & verifier rules
    fail_patterns = collect_failure_patterns(root, max_patterns=80, max_chars=150_000)
    if fail_patterns:
        sec_c = "\n=== SECTION C: VERIFY_MILESTONE GATE & RECENT FAILURE PATTERNS ===\n" + "\n".join(fail_patterns)
        sections.append(sec_c)
        used_chars += len(sec_c)

    # 4. ~120 real OpenAPI 3.x specs to pack up to target_chars (~3.5M tokens)
    remaining_chars = max(200_000, target_chars - used_chars)
    spec_parts = ["\n=== SECTION D: VALIDATED OPENAPI 3.x REFERENCE SPECIFICATIONS ==="]
    used_in_d = len(spec_parts[0])
    chosen_slugs: list[str] = []

    # Rotate starting offset per pass so each pass covers a fresh slice of ~120 real specs
    # Mix medium & large specs so ~120 specs naturally reach ~10-12 MB (~3M tokens)
    rich_specs = sorted(specs, key=lambda s: (s.size_bytes >= 30_000, s.size_bytes), reverse=True)
    if rich_specs:
        offset = ((pass_num - 1) * target_spec_count) % len(rich_specs)
        ordered = rich_specs[offset:] + rich_specs[:offset]
        # Aim for ~120 specs while capping each single giant spec so we genuinely pack ~120 distinct APIs
        per_spec_cap = max(32_000, int(remaining_chars / max(60, target_spec_count) * 1.05))
        for sp in ordered:
            if len(chosen_slugs) >= target_spec_count and used_in_d >= int(remaining_chars * 0.92):
                break
            if used_in_d >= remaining_chars - 2048:
                break
            try:
                raw = sp.path.read_text(encoding="utf-8", errors="ignore")
            except OSError:
                continue
            allowance = min(per_spec_cap, remaining_chars - used_in_d - 200)
            if allowance < 1000:
                break
            snippet = raw[:allowance]
            entry = f"\n--- OPENAPI_SPEC[{len(chosen_slugs)+1}]: {sp.slug} ({sp.size_bytes}B) ---\n{snippet}"
            spec_parts.append(entry)
            used_in_d += len(entry)
            chosen_slugs.append(sp.slug)

        # If ~120 specs were smaller than remaining_chars, keep adding additional unique real specs
        # (never repeating!) until we hit >= 95% of target_chars
        if used_in_d < int(remaining_chars * 0.95):
            seen_s = set(chosen_slugs)
            for sp in ordered:
                if used_in_d >= remaining_chars - 2048:
                    break
                if sp.slug in seen_s:
                    continue
                try:
                    raw = sp.path.read_text(encoding="utf-8", errors="ignore")
                except OSError:
                    continue
                allowance = min(250_000, remaining_chars - used_in_d - 200)
                if allowance < 1000:
                    break
                entry = f"\n--- OPENAPI_SPEC[{len(chosen_slugs)+1}]: {sp.slug} ({sp.size_bytes}B) ---\n{raw[:allowance]}"
                spec_parts.append(entry)
                used_in_d += len(entry)
                chosen_slugs.append(sp.slug)
                seen_s.add(sp.slug)

    sections.append("\n".join(spec_parts))
    system_prompt = "\n".join(sections)
    byte_len = len(system_prompt.encode("utf-8", errors="ignore"))
    est_tokens = int(byte_len / BYTES_PER_TOKEN)
    fp = hashlib.sha256(system_prompt[:65536].encode("utf-8", errors="ignore")).hexdigest()[:12]

    return ReferenceContext(
        system_prompt=system_prompt,
        est_tokens=est_tokens,
        byte_len=byte_len,
        core_files=core_files,
        gold_sdks=gold_names,
        spec_slugs=chosen_slugs,
        failure_patterns=len(fail_patterns),
        target_tokens=target_tokens,
        fingerprint=fp,
    )


def build_domain_batches(
    specs: list[SpecEntry],
    pass_num: int,
    min_specs: int = 8,
    max_specs: int = 12,
) -> list[SpecBatch]:
    """Group specs into domain-cohesive target batches for actionable evals, audits, and JSONL vectors."""
    by_domain: dict[str, list[SpecEntry]] = defaultdict(list)
    for sp in specs:
        by_domain[extract_domain(sp.slug)].append(sp)

    rng = random.Random(20261210 + pass_num * 97)
    domains = sorted(by_domain.keys())
    if pass_num > 1:
        rng.shuffle(domains)

    batches: list[SpecBatch] = []
    pass_name = f"ref35m-p{pass_num}"
    chunk_idx = 0
    leftovers: list[SpecEntry] = []

    for dom in domains:
        items = list(by_domain[dom])
        if pass_num > 1:
            rng.shuffle(items)
        while len(items) >= min_specs:
            take = items[:max_specs]
            items = items[max_specs:]
            chunk_idx += 1
            slugs_key = ",".join(s.slug for s in take)
            h = hashlib.sha1(f"{pass_name}:{dom}:{slugs_key}".encode()).hexdigest()[:10]
            batches.append(
                SpecBatch(
                    batch_id=f"{pass_name}-{sanitize_slug(dom)[:20]}-{chunk_idx:04d}-{h}",
                    domain=dom,
                    pass_name=pass_name,
                    specs=take,
                    est_tokens=sum(s.est_tokens for s in take),
                )
            )
        leftovers.extend(items)

    # Group leftover smaller domains into cross-domain batches
    while leftovers:
        take = leftovers[:max_specs]
        leftovers = leftovers[max_specs:]
        chunk_idx += 1
        slugs_key = ",".join(s.slug for s in take)
        h = hashlib.sha1(f"{pass_name}:xdom:{slugs_key}".encode()).hexdigest()[:10]
        batches.append(
            SpecBatch(
                batch_id=f"{pass_name}-xdomain-{chunk_idx:04d}-{h}",
                domain="cross-domain",
                pass_name=pass_name,
                specs=take,
                est_tokens=sum(s.est_tokens for s in take),
            )
        )

    return batches


def batch_is_complete(root: Path, batch_id: str) -> bool:
    return (root / "evals" / f"{batch_id}.json").exists() and (root / "audits" / f"{batch_id}.json").exists()


def build_batch_messages(ref_ctx: ReferenceContext, batch: SpecBatch, max_batch_spec_chars: int = 80_000) -> list[dict[str, str]]:
    """
    Pair the identical cached ~3.5M-token system reference context with a compact
    per-batch user prompt targeting concrete APIs in this batch.
    """
    target_lines: list[str] = []
    per_spec_excerpt = max(2500, max_batch_spec_chars // max(1, len(batch.specs)))
    for sp in batch.specs:
        try:
            raw = sp.path.read_text(encoding="utf-8", errors="ignore")
            # Extract paths summary + short excerpt so user message stays compact while cache hits!
            doc = json.loads(raw)
            paths = list((doc.get("paths") or {}).keys())[:25]
            title = (doc.get("info") or {}).get("title", sp.slug)
            servers = [s.get("url", "") for s in (doc.get("servers") or []) if isinstance(s, dict)][:3]
            target_lines.append(
                f"- slug={sp.slug} | title={title} | servers={servers} | paths({len(doc.get('paths') or {})})={paths}"
            )
        except Exception:
            target_lines.append(f"- slug={sp.slug} | excerpt={sp.path.read_text(encoding='utf-8', errors='ignore')[:per_spec_excerpt]}")

    user_prompt = (
        f"BATCH_ID: {batch.batch_id}\n"
        f"DOMAIN: {batch.domain}\n"
        f"TARGET_APIS ({len(batch.specs)}):\n"
        + "\n".join(target_lines)
        + "\n\nUsing the cached Orchid reference context (packages/core, top 20 gold-standard SDKs, "
        "verify_milestone.mjs failure patterns, and OpenAPI specs), produce ONE strict JSON object with these exact keys:\n"
        "{\n"
        '  "adversarial_jsonl_vectors": [\n'
        "    {\n"
        '      "id": "unique-vector-id",\n'
        '      "pkg": "<target api slug>",\n'
        '      "method": "GET|POST|PUT|PATCH|DELETE",\n'
        '      "path": "/exact/openapi/path",\n'
        '      "category": "ssrf|path_traversal|proto_pollution|crlf_header|redos|oauth_race|rate_limit_429|timeout_abort|malformed_json|schema_boundary",\n'
        '      "attack_payload": {"params": {}, "headers": {}, "body": null},\n'
        '      "mock_response": {"status": 429, "headers": {}, "body": ""},\n'
        '      "expected_behavior": "concrete SDK/MCP assertion to verify in bun test"\n'
        "    }\n"
        "  ],  // 24 concrete, actionable exploit & chaos test vectors across the target APIs (complete valid JSON, never truncate)\n"
        '  "cross_api_eval": {\n'
        '    "name": "eval suite name",\n'
        '    "description": "multi-API workflow evaluation spanning >= 3 target APIs",\n'
        '    "apis": ["slug1", "slug2", "slug3"],\n'
        '    "cases": [\n'
        '      {"id": "eval-1", "goal": "...", "tool_sequence": [{"api": "slug", "method": "GET", "path": "/..."}], "assertions": ["..."]}\n'
        "    ],\n"
        '    "eval_ts": "complete runnable TypeScript eval harness (no any, no TODO) exporting EVAL_SUITE and runEval()"\n'
        "  },\n"
        '  "workflow_mcp_ts": "complete TypeScript cross-API MCP workflow file using Zod schemas (no any, no TODO)",\n'
        '  "security_audit": {\n'
        '    "summary": "executive audit summary tying findings to verify_milestone.mjs gates & packages/core",\n'
        '    "findings": [\n'
        '      {"id": "SEC-01", "severity": "critical|high|medium", "pkg": "<slug or packages/core>", "vector": "...", "remediation": "concrete TS fix", "verify_gate": "redteam|chaos-tests|sub5kb|loc-purge"}\n'
        "    ],\n"
        '    "core_extractions": ["shared helper to extract into packages/core to cut LOC >= 50%"]\n'
        "  }\n"
        "}\n"
        "Return ONLY raw JSON."
    )

    return [
        {"role": "system", "content": ref_ctx.system_prompt},
        {"role": "user", "content": user_prompt},
    ]




def build_fresh_audit_messages(
    root: Path,
    all_specs: list[SpecEntry],
    batch: SpecBatch,
    target_tokens: int = 100_000,
) -> list[dict[str, str]]:
    # Sidecar v4 Fresh-Audit Mode: unique ~100k-token real SDK + OpenAPI audit per batch
    target_chars = max(80_000, int(target_tokens * BYTES_PER_TOKEN))
    parts: list[str] = [
        f"ORCHID_SECURITY_AUDIT_BATCH: {batch.batch_id} | DOMAIN: {batch.domain} | PASS: {batch.pass_name}\n"
        f"You are Orchid's staff TypeScript SDK & API security auditor. Audit the real packages and OpenAPI specs below.\n"
    ]
    used = len(parts[0])
    seen_slugs: set[str] = set()

    for sp in batch.specs:
        seen_slugs.add(sp.slug)
        pkg_dir = root / "packages" / sp.slug
        if pkg_dir.exists() and used < int(target_chars * 0.40):
            for rel in ("src/client.ts", "src/mcp.ts", "test/redteam.test.ts"):
                fp = pkg_dir / rel
                if fp.exists():
                    try:
                        code = fp.read_text(encoding="utf-8", errors="ignore")[:18_000]
                        blk = f"\n--- PKG_SOURCE: {sp.slug}/{rel} ---\n{code}"
                        if used + len(blk) < int(target_chars * 0.45):
                            parts.append(blk)
                            used += len(blk)
                    except OSError:
                        pass

    for sp in batch.specs:
        if used >= target_chars - 4000:
            break
        try:
            raw = sp.path.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue
        allow = min(65_000, target_chars - used - 3500)
        if allow < 1000:
            break
        blk = f"\n--- TARGET_OPENAPI_SPEC: {sp.slug} ({sp.size_bytes}B) ---\n{raw[:allow]}"
        parts.append(blk)
        used += len(blk)

    if used < target_chars - 6000 and all_specs:
        h = int(hashlib.sha1(batch.batch_id.encode()).hexdigest()[:8], 16)
        n = len(all_specs)
        start = h % n
        for step in range(min(n, 220)):
            if used >= target_chars - 3500:
                break
            sp = all_specs[(start + step) % n]
            if sp.slug in seen_slugs:
                continue
            seen_slugs.add(sp.slug)
            try:
                raw = sp.path.read_text(encoding="utf-8", errors="ignore")
            except OSError:
                continue
            allow = min(45_000, target_chars - used - 3200)
            if allow < 1000:
                break
            blk = f"\n--- RELATED_OPENAPI_SPEC: {sp.slug} ({sp.size_bytes}B) ---\n{raw[:allow]}"
            parts.append(blk)
            used += len(blk)

    parts.append(
        "\n\nReturn ONLY one compact, valid JSON object (no markdown fences) with these exact keys:\n"
        '{"adversarial_jsonl_vectors":[{"id":"v1","pkg":"<slug>","method":"GET","path":"/...","category":"ssrf|path_traversal|proto_pollution|crlf_header|rate_limit_429|timeout_abort|malformed_json","attack_payload":{},"mock_response":{"status":429},"expected_behavior":"..."}],'
        '"cross_api_eval":{"name":"<suite>","description":"<1-sentence workflow>","apis":["slug1","slug2"],"cases":[{"id":"e1","goal":"...","assertions":["..."]}]},'
        '"security_audit":{"summary":"<2-sentence audit>","findings":[{"id":"SEC-01","severity":"high","pkg":"<slug>","vector":"...","remediation":"...","verify_gate":"redteam"}],"core_extractions":["..."]}}\n'
        "Include 4 concrete adversarial_jsonl_vectors, 1 cross_api_eval case, and 2 security_audit findings referencing real endpoints above. Keep every string under 120 chars and total JSON under 900 tokens so it always finishes cleanly."
    )
    return [{"role": "user", "content": "".join(parts)}]


def extract_json_object(text: str) -> dict[str, Any]:
    s = text.strip()
    if s.startswith("```"):
        s = re.sub(r"^```[a-zA-Z]*\s*", "", s)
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


def append_jsonl_lines(path: Path, records: list[dict[str, Any]]) -> int:
    if not records:
        return 0
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = "".join(json.dumps(r, separators=(",", ":")) + "\n" for r in records)
    with path.open("a", encoding="utf-8") as f:
        f.write(payload)
        f.flush()
    return len(records)


def persist_batch_artifacts(
    root: Path,
    batch: SpecBatch,
    payload: dict[str, Any],
    usage: dict[str, int],
) -> tuple[int, int, int, int]:
    """
    Persist actionable artifacts to disk:
      1. fixtures/adversarial.jsonl (repo-wide) + packages/<slug>/fixtures/adversarial.jsonl & adversarial_vectors.json
      2. evals/<batch-id>.json & evals/<batch-id>.eval.ts + packages/_workflows/<batch-id>/mcp.ts
      3. audits/<batch-id>.json & audits/<batch-id>.md
    Returns: (workflows_written, fixtures_pkgs_written, vectors_written, audits_written)
    """
    now_iso = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())

    # 1. Adversarial JSONL vectors
    raw_vectors = payload.get("adversarial_jsonl_vectors")
    if not isinstance(raw_vectors, list):
        raw_vectors = []
    repo_records: list[dict[str, Any]] = []
    by_pkg: dict[str, list[dict[str, Any]]] = defaultdict(list)

    for idx, v in enumerate(raw_vectors):
        if not isinstance(v, dict):
            continue
        pkg_slug = sanitize_slug(str(v.get("pkg") or v.get("api") or (batch.specs[idx % len(batch.specs)].slug if batch.specs else "core")))
        rec = {
            "id": str(v.get("id") or f"{batch.batch_id}-v{idx+1}"),
            "batch_id": batch.batch_id,
            "pkg": pkg_slug,
            "method": str(v.get("method") or "GET").upper(),
            "path": str(v.get("path") or "/"),
            "category": str(v.get("category") or "chaos"),
            "attack_payload": v.get("attack_payload") if isinstance(v.get("attack_payload"), dict) else {},
            "mock_response": v.get("mock_response") if isinstance(v.get("mock_response"), dict) else {},
            "expected_behavior": str(v.get("expected_behavior") or ""),
            "created_at": now_iso,
        }
        repo_records.append(rec)
        if pkg_slug:
            by_pkg[pkg_slug].append(rec)

    vectors_written = append_jsonl_lines(root / "fixtures" / "adversarial.jsonl", repo_records)
    fixtures_pkgs = 0
    for pkg_slug, recs in by_pkg.items():
        pkg_fix_dir = root / "packages" / pkg_slug / "fixtures"
        append_jsonl_lines(pkg_fix_dir / "adversarial.jsonl", recs)
        # Keep adversarial_vectors.json updated for compatibility with existing scanners
        vec_json = pkg_fix_dir / "adversarial_vectors.json"
        existing: list[Any] = []
        if vec_json.exists():
            try:
                old = json.loads(vec_json.read_text(encoding="utf-8"))
                if isinstance(old, dict) and isinstance(old.get("vectors"), list):
                    existing = old["vectors"]
            except Exception:
                existing = []
        seen_ids = {str(x.get("id")) for x in existing if isinstance(x, dict)}
        merged = (list(existing) + [r for r in recs if r["id"] not in seen_ids])[-64:]
        atomic_write_text(
            vec_json,
            json.dumps(
                {
                    "api_slug": pkg_slug,
                    "updated_at": now_iso,
                    "batch_id": batch.batch_id,
                    "vector_count": len(merged),
                    "vectors": merged,
                },
                indent=2,
            ) + "\n",
        )
        fixtures_pkgs += 1

    # 2. Cross-API Evals + MCP Workflow
    eval_obj = payload.get("cross_api_eval")
    if not isinstance(eval_obj, dict):
        eval_obj = {"name": batch.batch_id, "apis": [s.slug for s in batch.specs], "cases": []}
    eval_ts = eval_obj.get("eval_ts")
    eval_meta = {
        "batch_id": batch.batch_id,
        "domain": batch.domain,
        "created_at": now_iso,
        "name": eval_obj.get("name", batch.batch_id),
        "description": eval_obj.get("description", ""),
        "apis": eval_obj.get("apis", [s.slug for s in batch.specs]),
        "cases": eval_obj.get("cases", []),
        "usage": usage,
    }
    if batch.pass_name.endswith("-p1"):
        atomic_write_text(root / "evals" / f"{batch.batch_id}.json", json.dumps(eval_meta, indent=2) + "\n")
    else:
        append_jsonl_lines(root / "evals" / "stream.jsonl", [eval_meta])
    if isinstance(eval_ts, str) and len(eval_ts.strip()) >= 20:
        atomic_write_text(root / "evals" / f"{batch.batch_id}.eval.ts", eval_ts.rstrip() + "\n")

    wf_written = 0
    wf_ts = payload.get("workflow_mcp_ts")
    if isinstance(wf_ts, str) and len(wf_ts.strip()) >= 20:
        wf_dir = root / "packages" / "_workflows" / batch.batch_id
        atomic_write_text(wf_dir / "mcp.ts", wf_ts.rstrip() + "\n")
        atomic_write_text(
            wf_dir / ".done.json",
            json.dumps({"batch_id": batch.batch_id, "completed_at": now_iso, "usage": usage}, indent=2) + "\n",
        )
        wf_written = 1

    # 3. Security Audit
    audit_obj = payload.get("security_audit")
    if not isinstance(audit_obj, dict):
        audit_obj = {"summary": "", "findings": [], "core_extractions": []}
    findings = audit_obj.get("findings") if isinstance(audit_obj.get("findings"), list) else []
    core_ext = audit_obj.get("core_extractions") if isinstance(audit_obj.get("core_extractions"), list) else []
    audit_doc = {
        "batch_id": batch.batch_id,
        "domain": batch.domain,
        "created_at": now_iso,
        "summary": str(audit_obj.get("summary") or ""),
        "finding_count": len(findings),
        "findings": findings,
        "core_extractions": core_ext,
        "usage": usage,
    }
    if batch.pass_name.endswith("-p1"):
        atomic_write_text(root / "audits" / f"{batch.batch_id}.json", json.dumps(audit_doc, indent=2) + "\n")
    else:
        append_jsonl_lines(root / "audits" / "stream.jsonl", [audit_doc])

    md_lines = [
        f"# Security Audit — `{batch.batch_id}` ({batch.domain})",
        f"_Generated: `{now_iso}` | Findings: `{len(findings)}` | Vectors: `{vectors_written}`_",
        "",
        str(audit_obj.get("summary") or "Automated cross-API security audit."),
        "",
        "## Findings",
    ]
    for f_item in findings:
        if isinstance(f_item, dict):
            md_lines.append(
                f"- **[{str(f_item.get('severity', 'medium')).upper()}] `{f_item.get('id', 'SEC')}` (`{f_item.get('pkg', '?')}`)** — "
                f"{f_item.get('vector', '')} | Fix: {f_item.get('remediation', '')}"
            )
    if core_ext:
        md_lines.extend(["", "## Recommended `@factory/core` Extractions"])
        for ce in core_ext:
            md_lines.append(f"- {ce}")
    atomic_write_text(root / "audits" / f"{batch.batch_id}.md", "\n".join(md_lines) + "\n")

    return wf_written, fixtures_pkgs, vectors_written, 1


@dataclass
class BurnerStats:
    started_at: float = field(default_factory=time.time)
    requests_sent: int = 0
    requests_ok: int = 0
    requests_failed: int = 0
    rate_limits_429: int = 0
    rate_limits_429_tpm: int = 0
    rate_limits_429_conc_tok: int = 0
    rate_limits_429_conc_req: int = 0
    batches_completed: int = 0
    batches_skipped_idempotent: int = 0
    workflows_written: int = 0
    fixtures_written: int = 0
    vectors_written: int = 0
    evals_written: int = 0
    audits_written: int = 0
    prompt_tokens: int = 0
    cached_tokens: int = 0
    output_tokens: int = 0
    in_flight: int = 0
    current_pass: int = 1
    model: str = DEFAULT_MODEL
    reasoning_effort: str = "high"
    target_rpm: int = 2600
    max_concurrency: int = 52
    prefix_est_tokens: int = 0
    prefix_bytes: int = 0
    prefix_specs_count: int = 0
    prefix_gold_sdks: int = 0
    prefix_failure_patterns: int = 0
    last_http_status: int = 0
    last_error_snippet: str = ""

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
        self.rate_limits_429_tpm = int(d.get("rate_limits_429_tpm", 0))
        self.rate_limits_429_conc_tok = int(d.get("rate_limits_429_conc_tok", 0))
        self.rate_limits_429_conc_req = int(d.get("rate_limits_429_conc_req", 0))
        self.batches_completed = int(d.get("batches_completed", 0))
        self.workflows_written = int(d.get("workflows_written", 0))
        self.fixtures_written = int(d.get("fixtures_written", 0))
        self.vectors_written = int(d.get("vectors_written", 0))
        self.evals_written = int(d.get("evals_written", 0))
        self.audits_written = int(d.get("audits_written", 0))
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
            "reasoning_effort": self.reasoning_effort,
            "target_rpm": self.target_rpm,
            "max_concurrency": self.max_concurrency,
            "in_flight": self.in_flight,
            "keys_warmed": self.keys_warmed,
            "keys_total": self.keys_total,
            "current_pass": self.current_pass,
            "prefix_est_tokens": self.prefix_est_tokens,
            "prefix_bytes": self.prefix_bytes,
            "prefix_specs_count": self.prefix_specs_count,
            "prefix_gold_sdks": self.prefix_gold_sdks,
            "prefix_failure_patterns": self.prefix_failure_patterns,
            "requests_sent": self.requests_sent,
            "requests_ok": self.requests_ok,
            "requests_failed": self.requests_failed,
            "rate_limits_429": self.rate_limits_429,
            "rate_limits_429_tpm": self.rate_limits_429_tpm,
            "rate_limits_429_conc_tok": self.rate_limits_429_conc_tok,
            "rate_limits_429_conc_req": self.rate_limits_429_conc_req,
            "batches_completed": self.batches_completed,
            "batches_skipped_idempotent": self.batches_skipped_idempotent,
            "workflows_written": self.workflows_written,
            "fixtures_written": self.fixtures_written,
            "vectors_written": self.vectors_written,
            "evals_written": self.evals_written,
            "audits_written": self.audits_written,
            "prompt_tokens": self.prompt_tokens,
            "fresh_input_tokens": fresh_in,
            "cached_tokens": self.cached_tokens,
            "output_tokens": self.output_tokens,
            "total_tokens": total,
            "tokens_per_sec": round(total / elapsed, 2),
            "shadow_cost_usd": round(shadow_usd, 6),
            "last_http_status": self.last_http_status,
            "last_error_snippet": self.last_error_snippet,
        }


class AdaptivePrefixHolder:
    """Allows stepping down prefix size cleanly ONLY if SubQ returns a hard 400/413 size limit."""

    def __init__(self, root: Path, specs: list[SpecEntry], ref_ctx: ReferenceContext, target_spec_count: int, pass_num: int) -> None:
        self.root = root
        self.specs = specs
        self.ref_ctx = ref_ctx
        self.target_spec_count = target_spec_count
        self.pass_num = pass_num
        self._lock = asyncio.Lock()
        self._steps = [1_500_000, 950_000, 600_000, 450_000, 300_000, 200_000]

    async def maybe_step_down(self, reason: str) -> bool:
        async with self._lock:
            cur = self.ref_ctx.target_tokens
            next_targets = [t for t in self._steps if t < cur]
            if not next_targets:
                return False
            nxt = next_targets[0]
            print(
                f"[sidecar] stepping down reference prefix {cur:,} -> {nxt:,} est tokens due to: {reason[:160]}",
                file=sys.stderr,
                flush=True,
            )
            self.ref_ctx = build_reference_context(
                self.root,
                self.specs,
                target_tokens=nxt,
                target_spec_count=self.target_spec_count,
                pass_num=self.pass_num,
            )
            return True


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
    prefix_holder: AdaptivePrefixHolder,
    batch: SpecBatch,
    max_output_tokens: int,
    max_retries: int,
    reasoning_effort: str = "minimal",
    fresh_audit_mode: bool = False,
    all_specs: list[SpecEntry] | None = None,
    fresh_batch_tokens: int = 100_000,
) -> bool:
    if batch_is_complete(root, batch.batch_id):
        async with stats_lock:
            stats.batches_skipped_idempotent += 1
        return True

    async with sem:
        async with stats_lock:
            stats.in_flight += 1
        try:
            for attempt in range(1, max_retries + 1):
                if STOP_EVENT.is_set():
                    return False

                ref_ctx = prefix_holder.ref_ctx
                if fresh_audit_mode:
                    messages = build_fresh_audit_messages(root, all_specs or [], batch, target_tokens=fresh_batch_tokens)
                else:
                    messages = build_batch_messages(ref_ctx, batch)
                req_body: dict[str, Any] = {
                    "model": model,
                    "messages": messages,
                    "max_tokens": max_output_tokens,
                    "response_format": {"type": "json_object"},
                }
                if reasoning_effort:
                    req_body["reasoning_effort"] = reasoning_effort

                await bucket.acquire()
                slot = await pool.acquire()
                async with stats_lock:
                    stats.requests_sent += 1
                    stats.prefix_est_tokens = ref_ctx.est_tokens
                    stats.prefix_bytes = ref_ctx.byte_len
                    stats.prefix_specs_count = len(ref_ctx.spec_slugs)
                    stats.prefix_gold_sdks = len(ref_ctx.gold_sdks)
                    stats.prefix_failure_patterns = ref_ctx.failure_patterns

                headers = {
                    "Authorization": f"Bearer {slot.secret}",
                    "Content-Type": "application/json",
                    "User-Agent": "orchid-sidecar-burner/3.0",
                }
                try:
                    try:
                        async with session.post(
                            f"{base_url}/chat/completions",
                            json=req_body,
                            headers=headers,
                        ) as resp:
                            status_code = resp.status
                            ra_hdr = resp.headers.get("Retry-After")
                            body_text = await resp.text()
                    finally:
                        await pool.release(slot)

                    async with stats_lock:
                        stats.last_http_status = status_code

                    if status_code == 429:
                        low_body = body_text.lower()
                        ra_val = float(ra_hdr) if (ra_hdr and ra_hdr.replace(".", "", 1).isdigit()) else None
                        min_d = 12.0 if "per minute" in low_body else 5.0
                        delay = await pool.mark_rate_limited(slot, ra_val, min_delay=min_d)
                        async with stats_lock:
                            stats.rate_limits_429 += 1
                            if "per minute" in low_body:
                                stats.rate_limits_429_tpm += 1
                            elif "concurrent input tokens" in low_body:
                                stats.rate_limits_429_conc_tok += 1
                            else:
                                stats.rate_limits_429_conc_req += 1
                            stats.last_error_snippet = body_text[:200]
                        await asyncio.sleep(min(delay, 15.0))
                        continue

                    if status_code in (401, 403):
                        await pool.mark_auth_failure(slot)
                        print(f"[sidecar] key {slot.name} refused (HTTP {status_code}); disabled", file=sys.stderr, flush=True)
                        continue

                    if status_code in (400, 413):
                        low_body = body_text.lower()
                        async with stats_lock:
                            stats.last_error_snippet = body_text[:200]
                        if any(k in low_body for k in ("context", "maximum", "too large", "token", "length", "payload", "body")):
                            stepped = await prefix_holder.maybe_step_down(body_text)
                            if stepped:
                                continue
                        async with stats_lock:
                            stats.requests_failed += 1
                        return False

                    if status_code >= 500:
                        await pool.mark_transient_error(slot)
                        async with stats_lock:
                            stats.last_error_snippet = f"HTTP {status_code}: {body_text[:180]}"
                        await asyncio.sleep(min(2.0 * attempt, 12.0))
                        continue

                    if status_code != 200:
                        async with stats_lock:
                            stats.requests_failed += 1
                            stats.last_error_snippet = f"HTTP {status_code}: {body_text[:180]}"
                        return False

                    await pool.mark_success(slot)
                    data = json.loads(body_text)
                    usage = data.get("usage") or {}
                    p_tok = int(usage.get("prompt_tokens") or 0)
                    c_tok = int(
                        usage.get("cached_tokens")
                        or (usage.get("prompt_tokens_details") or {}).get("cached_tokens")
                        or 0
                    )
                    o_tok = int(usage.get("completion_tokens") or 0)

                    async with stats_lock:
                        stats.requests_ok += 1
                        stats.prompt_tokens += p_tok
                        stats.cached_tokens += c_tok
                        stats.output_tokens += o_tok
                        stats.last_error_snippet = ""

                    choices = data.get("choices") or []
                    content = ((choices[0].get("message") or {}).get("content") or "") if choices else ""
                    if not content:
                        await asyncio.sleep(1.0)
                        continue

                    try:
                        parsed = extract_json_object(content)
                        wf_w, fix_p, vec_w, aud_w = persist_batch_artifacts(
                            root,
                            batch,
                            parsed,
                            {"prompt_tokens": p_tok, "cached_tokens": c_tok, "output_tokens": o_tok},
                        )
                        async with stats_lock:
                            stats.batches_completed += 1
                            stats.workflows_written += wf_w
                            stats.fixtures_written += fix_p
                            stats.vectors_written += vec_w
                            stats.evals_written += 1
                            stats.audits_written += aud_w
                        return True
                    except Exception as parse_err:
                        async with stats_lock:
                            stats.last_error_snippet = f"parse/persist: {str(parse_err)[:160]}"
                        if attempt < max_retries:
                            await asyncio.sleep(1.0)
                            continue
                        async with stats_lock:
                            stats.requests_failed += 1
                        return False

                except (aiohttp.ClientError, asyncio.TimeoutError) as net_err:
                    await pool.mark_transient_error(slot)
                    async with stats_lock:
                        stats.last_error_snippet = f"{type(net_err).__name__}: {str(net_err)[:140]}"
                    await asyncio.sleep(min(2.0 * attempt, 12.0))
                except asyncio.CancelledError:
                    raise
                except Exception as exc:
                    async with stats_lock:
                        stats.requests_failed += 1
                        stats.last_error_snippet = f"{type(exc).__name__}: {str(exc)[:140]}"
                    return False

            async with stats_lock:
                stats.requests_failed += 1
            return False
        finally:
            async with stats_lock:
                stats.in_flight = max(0, stats.in_flight - 1)


async def flush_telemetry(root: Path, state_path: Path, stats: BurnerStats, stats_lock: asyncio.Lock, pool: KeyPool | None = None) -> None:
    async with stats_lock:
        if pool is not None:
            stats.keys_warmed = sum(1 for s in pool.slots if s.cache_warmed)
            stats.keys_total = len(pool.slots)
        snap = stats.to_dict()
    atomic_write_text(state_path, json.dumps(snap, indent=2) + "\n")


async def telemetry_loop(root: Path, state_path: Path, stats: BurnerStats, stats_lock: asyncio.Lock, interval: float, pool: KeyPool | None = None) -> None:
    while not STOP_EVENT.is_set():
        try:
            await flush_telemetry(root, state_path, stats, stats_lock, pool)
        except Exception as exc:
            print(f"[sidecar] telemetry flush error: {exc}", file=sys.stderr, flush=True)
        try:
            await asyncio.wait_for(STOP_EVENT.wait(), timeout=max(2.0, interval))
        except asyncio.TimeoutError:
            pass
    await flush_telemetry(root, state_path, stats, stats_lock, pool)


async def run_burner(args: argparse.Namespace) -> int:
    root = Path(args.dir).resolve()
    base_url, default_model, keys = load_subq_config(root, args.keys_file)
    model = args.model or default_model
    specs = discover_specs(root)
    if not specs:
        print(f"[sidecar] ERROR: no valid OpenAPI specs found in {root / 'specs' / 'valid'}", file=sys.stderr, flush=True)
        return 1

    cfg_override = root / ".atrui" / "sidecar_config.json"
    if cfg_override.exists():
        try:
            ov = json.loads(cfg_override.read_text(encoding="utf-8"))
            if ov.get("reasoning_effort"):
                args.reasoning_effort = str(ov["reasoning_effort"])
            if ov.get("prefix_target_tokens"):
                args.prefix_target_tokens = int(ov["prefix_target_tokens"])
            if ov.get("prefix_specs"):
                args.prefix_specs = int(ov["prefix_specs"])
            if ov.get("max_output_tokens"):
                args.max_output_tokens = int(ov["max_output_tokens"])
            if ov.get("per_key_concurrency"):
                args.per_key_concurrency = int(ov["per_key_concurrency"])
            if ov.get("concurrency"):
                args.concurrency = int(ov["concurrency"])
            if ov.get("rpm"):
                args.rpm = float(ov["rpm"])
            args.fresh_audit_mode = bool(ov.get("fresh_audit_mode", False))
            args.fresh_batch_tokens = int(ov.get("fresh_batch_tokens", 100000))
        except Exception:
            pass
    state_path = root / ".atrui" / "sidecar_state.json"
    limit_path = root / ".atrui" / "sidecar_limit.json"
    stats = BurnerStats(
        model=model,
        reasoning_effort=args.reasoning_effort,
        target_rpm=int(args.rpm),
        max_concurrency=args.concurrency,
    )
    stats.load_prior(state_path)
    stats_lock = asyncio.Lock()

    fresh_mode = bool(getattr(args, "fresh_audit_mode", False))
    fresh_tok = int(getattr(args, "fresh_batch_tokens", 100000))
    pool = KeyPool(keys, max_per_key=args.per_key_concurrency, limit_file=limit_path, skip_warmup=fresh_mode)
    bucket = TokenBucket(args.rpm)
    sem = asyncio.Semaphore(args.concurrency)

    loop = asyncio.get_running_loop()
    for sig in (signal.SIGINT, signal.SIGTERM):
        try:
            loop.add_signal_handler(sig, STOP_EVENT.set)
        except NotImplementedError:
            pass

    connector = aiohttp.TCPConnector(limit=max(64, args.concurrency + 16), ttl_dns_cache=300)
    timeout = aiohttp.ClientTimeout(total=args.request_timeout, sock_connect=20, sock_read=args.request_timeout)

    print(
        f"[sidecar] starting v4.0 (fresh 100k real-spec+SDK deep-audit engine | max $/hr + tok/s) | keys={len(keys)} | model={model} "
        f"| per_key={args.per_key_concurrency} | concurrency={args.concurrency} | rpm={args.rpm:.0f} "
        f"| prefix_target={args.prefix_target_tokens:,} | reasoning={args.reasoning_effort} | max_out={args.max_output_tokens} | timeout={args.request_timeout}s",
        flush=True,
    )

    telem_task = asyncio.create_task(telemetry_loop(root, state_path, stats, stats_lock, args.telemetry_interval, pool))
    start_monotonic = time.monotonic()
    max_duration_sec = args.duration_hours * 3600.0 if args.duration_hours > 0 else 0.0
    dispatched_total = 0

    try:
        async with aiohttp.ClientSession(connector=connector, timeout=timeout) as session:
            pass_num = 1
            # Requests still running are kept across passes. Previously every pass ended by
            # waiting for its slowest request, so slots sat idle for minutes at each pass end
            # and the hourly spend / token rate collapsed. Now the next pass starts feeding
            # work immediately while the last few requests of the old pass finish.
            active_tasks: set[asyncio.Task[bool]] = set()
            while not STOP_EVENT.is_set():
                if args.max_passes > 0 and pass_num > args.max_passes:
                    break
                if max_duration_sec > 0 and (time.monotonic() - start_monotonic) >= max_duration_sec:
                    break

                ref_ctx = build_reference_context(
                    root,
                    specs,
                    target_tokens=args.prefix_target_tokens,
                    target_spec_count=args.prefix_specs,
                    pass_num=pass_num,
                )
                prefix_holder = AdaptivePrefixHolder(root, specs, ref_ctx, args.prefix_specs, pass_num)
                async with stats_lock:
                    stats.current_pass = pass_num
                    stats.prefix_est_tokens = ref_ctx.est_tokens
                    stats.prefix_bytes = ref_ctx.byte_len
                    stats.prefix_specs_count = len(ref_ctx.spec_slugs)
                    stats.prefix_gold_sdks = len(ref_ctx.gold_sdks)
                    stats.prefix_failure_patterns = ref_ctx.failure_patterns

                print(
                    f"[sidecar] pass {pass_num} reference context built: ~{ref_ctx.est_tokens:,} est tokens "
                    f"({ref_ctx.byte_len/1e6:.2f} MB) | core_files={ref_ctx.core_files} "
                    f"| gold_sdks={len(ref_ctx.gold_sdks)} | ref_specs={len(ref_ctx.spec_slugs)} "
                    f"| failure_patterns={ref_ctx.failure_patterns} | fp={ref_ctx.fingerprint}",
                    flush=True,
                )

                batches = build_domain_batches(
                    specs,
                    pass_num=pass_num,
                    min_specs=args.min_specs,
                    max_specs=args.max_specs,
                )
                pending = [b for b in batches if not batch_is_complete(root, b.batch_id)]
                skipped = len(batches) - len(pending)
                if skipped:
                    async with stats_lock:
                        stats.batches_skipped_idempotent += skipped
                if args.max_batches > 0:
                    pending = pending[: max(0, args.max_batches - dispatched_total)]

                if pending:
                    print(f"[sidecar] pass {pass_num}: dispatching {len(pending)} batches ({skipped} skipped)", flush=True)
                    window = max(args.concurrency * 2, 64)
                    for idx, batch in enumerate(pending):
                        if STOP_EVENT.is_set():
                            break
                        if max_duration_sec > 0 and (time.monotonic() - start_monotonic) >= max_duration_sec:
                            STOP_EVENT.set()
                            break
                        # Gentle warm-up stagger for first 13 requests (1 per key) so SubQ populates
                        # KV-cache cleanly before ramping all 4 concurrent slots per key!
                        if pass_num > 1:
                            pass  # later passes reuse warm caches, so no slow start is needed
                        elif fresh_mode:
                            if idx < args.concurrency:
                                await asyncio.sleep(0.08)
                        else:
                            if idx < len(keys):
                                await asyncio.sleep(0.6)
                            elif idx == len(keys):
                                await asyncio.sleep(4.0)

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
                                prefix_holder=prefix_holder,
                                batch=batch,
                                max_output_tokens=args.max_output_tokens,
                                max_retries=args.max_retries,
                                reasoning_effort=args.reasoning_effort,
                                fresh_audit_mode=fresh_mode,
                                all_specs=specs,
                                fresh_batch_tokens=fresh_tok,
                            )
                        )
                        active_tasks.add(task)
                        dispatched_total += 1
                        if len(active_tasks) >= window:
                            done, active_tasks = await asyncio.wait(active_tasks, return_when=asyncio.FIRST_COMPLETED)
                            for t in done:
                                if not t.cancelled():
                                    t.exception()

                if args.max_batches > 0 and dispatched_total >= args.max_batches:
                    break
                pass_num += 1

            # Only when the whole run is ending do we wait for the last running requests.
            if active_tasks:
                await asyncio.gather(*active_tasks, return_exceptions=True)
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
    p = argparse.ArgumentParser(description="Orchid 3.5M-token reference-cached sidecar burner")
    p.add_argument("--dir", default=".", help="Orchid repository root")
    p.add_argument("--keys-file", default="keys.env", help="Path to keys.env relative to --dir")
    p.add_argument("--model", default="", help="Override SubQ model slug (default: subq-savant-1.4)")
    p.add_argument("--concurrency", type=int, default=52, help="Global async worker concurrency cap (default: 52)")
    p.add_argument("--per-key-concurrency", type=int, default=4, help="Strict max in-flight requests per API key (default: 4)")
    p.add_argument("--reasoning-effort", default="high", help="Reasoning effort sent to SubQ (default: high)")
    p.add_argument("--rpm", type=float, default=2600.0, help="Target RPM rate limit (default: 2600)")
    p.add_argument("--prefix-target-tokens", type=int, default=1_500_000, help="Target cached system reference context tokens (default: 1,500,000)")
    p.add_argument("--prefix-specs", type=int, default=120, help="Target number of real OpenAPI specs in cached reference context (default: 120)")
    p.add_argument("--min-specs", type=int, default=8, help="Min target specs per batch (default: 8)")
    p.add_argument("--max-specs", type=int, default=12, help="Max target specs per batch (default: 12)")
    p.add_argument("--max-output-tokens", type=int, default=16384, help="Max completion tokens per batch (default: 16384)")
    p.add_argument("--max-retries", type=int, default=6, help="Retries per batch on transient/429 errors")
    p.add_argument("--request-timeout", type=int, default=600, help="Per-request HTTP timeout in seconds (default: 600)")
    p.add_argument("--telemetry-interval", type=float, default=10.0, help="Seconds between state flushes")
    p.add_argument("--duration-hours", type=float, default=72.0, help="Run duration in hours (0 = unlimited)")
    p.add_argument("--max-passes", type=int, default=0, help="Max passes (0 = unlimited)")
    p.add_argument("--max-batches", type=int, default=0, help="Stop after N batches (0 = unlimited)")
    return p.parse_args()


def main() -> int:
    return asyncio.run(run_burner(parse_args()))


if __name__ == "__main__":
    raise SystemExit(main())
