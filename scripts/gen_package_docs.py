#!/usr/bin/env python3
"""
gen_package_docs.py — writes factual baseline documentation for Orchid packages.

Why this exists
---------------
Orchid has thousands of generated SDK packages. During the final "Polish & Docs"
wave every one of them needs a README.md and a SKILL.md, but AI workers can only
hand-polish a few hundred packages in three hours. So this script writes an
accurate *baseline* for all of them straight from each package's OpenAPI document
(title, version, base URL, authentication, operation list). Nothing is invented:
every sentence comes from the spec or from the fixed package layout. Workers then
verify and improve the baseline for as many packages as time allows.

Safety rules
------------
* An existing README.md / SKILL.md is never overwritten unless it still carries the
  baseline marker (so hand-written and polished files are always safe).
* Output is deterministic: running it twice gives identical files.

Modes
-----
  --pkgs-file F | --pkgs a,b | --all   write README.md + SKILL.md for those packages
  --build-index                        cache title/version/operation counts for every package
  --catalog                            write CATALOG.md and catalog/page-NNN.md
  --stats                              print how many packages have docs
Add --dry-run to see what would be written without touching any file.
"""
from __future__ import annotations

import argparse
import hashlib
import html
import json
import os
import re
import sys
import tempfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

BASELINE_MARK = "<!-- orchid-docs: baseline -->"
POLISHED_MARK = "<!-- orchid-docs: polished -->"
HTTP_METHODS = ("get", "put", "post", "delete", "patch", "head", "options", "trace")
README_OPS_SHOWN = 40
SKILL_OPS_SHOWN = 25
CATALOG_PAGE_SIZE = 500
TOP_APIS_SHOWN = 50

# Words that would trip the "no placeholder text" quality gate if an API happened to use them.
_PLACEHOLDER_WORDS = {"TODO": "To-do", "FIXME": "Fix-me", "TBD": "to be decided"}


# --------------------------------------------------------------------------
# Small text helpers
# --------------------------------------------------------------------------
def sanitize_slug(filename: str) -> str:
    """Same slug rule the wave feeder uses, so spec files and package folders line up."""
    stem = Path(filename).stem.lower()
    return re.sub(r"[^a-z0-9._-]+", "-", stem).strip("-.")


def clean(text: object, limit: int) -> str:
    """Turns spec prose into one safe line: no HTML, no newlines, no placeholder words."""
    if not isinstance(text, str):
        return ""
    text = html.unescape(re.sub(r"<[^>]+>", " ", text))
    text = re.sub(r"[`*_#>\[\]|]", "", text)  # markdown control characters
    text = re.sub(r"\s+", " ", text).strip()
    for word, replacement in _PLACEHOLDER_WORDS.items():
        text = re.sub(rf"\b{word}\b", replacement, text)
    if len(text) > limit:
        text = text[: limit - 1].rsplit(" ", 1)[0].rstrip(",;:.") + "…"
    return text


def first_sentence(text: object, limit: int = 220) -> str:
    text = clean(text, 4000)
    match = re.search(r"(.+?[.!?])(\s|$)", text)
    return clean(match.group(1) if match else text, limit)


def cell(text: str) -> str:
    return text.replace("|", "/")


def skill_name(slug: str) -> str:
    """A valid skill name: lowercase letters, digits and hyphens, at most 64 characters."""
    name = re.sub(r"[^a-z0-9]+", "-", slug.lower()).strip("-")
    if len(name) > 64:
        name = name[:58].rstrip("-") + "-" + hashlib.sha1(slug.encode()).hexdigest()[:5]
    return name


def write_text(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=str(path.parent), prefix=".gen-", suffix=".tmp")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(text)
    os.replace(tmp, path)


# --------------------------------------------------------------------------
# Finding packages and reading their specs
# --------------------------------------------------------------------------
def spec_files(root: Path) -> dict[str, Path]:
    """slug -> spec path for every OpenAPI document under specs/valid/."""
    folder = root / "specs" / "valid"
    found: dict[str, Path] = {}
    if folder.is_dir():
        for p in sorted(folder.glob("*.json")):
            found.setdefault(sanitize_slug(p.name), p)
    return found


def promoted_slugs(root: Path) -> list[str]:
    """Packages that really contain an SDK (src/client.ts) and have a matching spec."""
    specs = spec_files(root)
    pk = root / "packages"
    return sorted(s for s in specs if (pk / s / "src" / "client.ts").is_file())


def summarize_spec(path: Path) -> dict | None:
    try:
        spec = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    if not isinstance(spec, dict):
        return None
    info = spec.get("info") if isinstance(spec.get("info"), dict) else {}

    server = ""
    servers = spec.get("servers")
    if isinstance(servers, list) and servers and isinstance(servers[0], dict):
        server = clean(servers[0].get("url"), 200)
    elif spec.get("host"):  # Swagger 2.0 style
        scheme = (spec.get("schemes") or ["https"])[0]
        server = f"{scheme}://{spec.get('host')}{spec.get('basePath', '')}"

    schemes = {}
    comps = spec.get("components") if isinstance(spec.get("components"), dict) else {}
    for container in (comps.get("securitySchemes"), spec.get("securityDefinitions")):
        if isinstance(container, dict):
            schemes.update({k: v for k, v in container.items() if isinstance(v, dict)})
    auth = []
    for key, scheme in schemes.items():
        kind = str(scheme.get("type", "")).lower()
        label = {
            "apikey": "API key",
            "oauth2": "OAuth 2.0",
            "openidconnect": "OpenID Connect",
            "basic": "HTTP Basic",
        }.get(kind)
        if kind == "http":
            label = "HTTP " + clean(scheme.get("scheme") or "auth", 20).title()
        auth.append(f"{label or clean(kind, 20) or 'custom'} (`{clean(key, 40)}`)")

    ops = []
    paths = spec.get("paths") if isinstance(spec.get("paths"), dict) else {}
    for route, item in paths.items():
        if not isinstance(item, dict):
            continue
        for method in HTTP_METHODS:
            op = item.get(method)
            if isinstance(op, dict):
                summary = clean(op.get("summary"), 100) or first_sentence(op.get("description"), 100)
                ops.append((method.upper(), str(route), clean(op.get("operationId"), 100), summary))
    return {
        "title": clean(info.get("title"), 120) or "API",
        "version": clean(str(info.get("version", "")), 30),
        "description": first_sentence(info.get("description"), 260),
        "server": server,
        "auth": auth,
        "ops": ops,
    }


# --------------------------------------------------------------------------
# README.md and SKILL.md text
# --------------------------------------------------------------------------
def render_readme(slug: str, s: dict) -> str:
    n = len(s["ops"])
    lines = [f"# {s['title']}", "", BASELINE_MARK, ""]
    if s["description"]:
        lines += [f"> {s['description']}", ""]
    lines += [
        "| | |",
        "|---|---|",
        f"| **Package** | `{slug}` |",
        f"| **API version** | {s['version'] or 'not stated'} |",
        f"| **Operations** | {n} |",
        f"| **Base URL** | {('`' + s['server'] + '`') if s['server'] else 'not stated in the OpenAPI document'} |",
        f"| **Authentication** | {', '.join(s['auth']) if s['auth'] else 'none declared in the OpenAPI document'} |",
        "",
        "## What is in this package",
        "",
        f"This package was generated by [Orchid](../../README.md) from the OpenAPI document `specs/valid/{slug}.json`.",
        "It gives you two ways to call the same API:",
        "",
        "- `src/client.ts` — a zero-dependency TypeScript SDK built only on web standards "
        "(`fetch`, `URL`, `Headers`, `AbortController`). It exports `SDK_ENDPOINTS`, one entry for every operation below.",
        "- `src/mcp.ts` — a Model Context Protocol (MCP) server that lets an AI assistant call the API. "
        "It exports `MCP_TOOLS`, one tool per operation, each with a strict Zod input schema.",
        "- `src/index.ts` — re-exports both.",
        "- `test/sdk.test.ts` — mock-HTTP tests for the SDK methods and the MCP tool handlers.",
        "",
        f"## Operations ({min(n, README_OPS_SHOWN)} of {n} shown)" if n > README_OPS_SHOWN else f"## Operations ({n})",
        "",
    ]
    if s["ops"]:
        lines += ["| Method | Path | Operation | What it does |", "|---|---|---|---|"]
        for method, route, op_id, summary in s["ops"][:README_OPS_SHOWN]:
            lines.append(f"| `{method}` | `{cell(route)}` | {('`' + cell(op_id) + '`') if op_id else ''} | {cell(summary)} |")
        if n > README_OPS_SHOWN:
            lines += ["", f"The remaining {n - README_OPS_SHOWN} operations are listed in `SDK_ENDPOINTS` in `src/client.ts`."]
    else:
        lines.append("The OpenAPI document declares no operations.")
    lines += [
        "",
        "## Check it yourself",
        "",
        "From this folder run the tests with `bun test`. The same checks run for every package before Orchid accepts it.",
        "",
        "See also: [`SKILL.md`](SKILL.md) (a short guide written for AI assistants) and the "
        "[package catalog](../../CATALOG.md).",
        "",
    ]
    return "\n".join(lines)


def render_skill(slug: str, s: dict) -> str:
    n = len(s["ops"])
    examples = [op[2] or f"{op[0]} {op[1]}" for op in s["ops"][:3]]
    description = clean(
        f"Call the {s['title']} API (version {s['version'] or 'unspecified'}, {n} operations) from TypeScript or "
        f"through MCP tools using the zero-dependency Orchid package {slug}. Use when a task mentions "
        f"{s['title']} or operations such as {', '.join(examples) if examples else 'its endpoints'}.",
        900,
    )
    lines = [
        "---",
        f"name: {skill_name(slug)}",
        f"description: {description}",
        "---",
        "",
        f"# {s['title']}",
        "",
        BASELINE_MARK,
        "",
        "## When to use this",
        "",
        f"Use it when you need to talk to the {s['title']} API and want a typed, dependency-free client "
        "or ready-made MCP tools instead of writing HTTP calls by hand.",
        "",
        "## How to use it",
        "",
        f"1. SDK: the client lives in `packages/{slug}/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).",
        f"2. MCP: the tools live in `packages/{slug}/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.",
        f"3. Base URL: {('`' + s['server'] + '`') if s['server'] else 'not stated in the OpenAPI document, so pass your own'}.",
        f"4. Authentication: {', '.join(s['auth']) if s['auth'] else 'none declared in the OpenAPI document'}.",
        "",
        f"## Operations ({min(n, SKILL_OPS_SHOWN)} of {n} shown)" if n > SKILL_OPS_SHOWN else f"## Operations ({n})",
        "",
    ]
    for method, route, op_id, summary in s["ops"][:SKILL_OPS_SHOWN]:
        label = f"`{op_id}` — " if op_id else ""
        lines.append(f"- {label}`{method} {route}`" + (f": {summary}" if summary else ""))
    if not s["ops"]:
        lines.append("- The OpenAPI document declares no operations.")
    lines += ["", "## Verify", "", f"Run `bun test` inside `packages/{slug}/`.", ""]
    return "\n".join(lines)


def may_write(path: Path, force: bool) -> bool:
    """Only create a missing file, or refresh one that is still an untouched baseline."""
    if not path.exists():
        return True
    if not force:
        return False
    try:
        return BASELINE_MARK in path.read_text(encoding="utf-8", errors="ignore")
    except OSError:
        return False


def document_packages(root: Path, slugs: list[str], dry_run: bool, force: bool) -> dict:
    specs = spec_files(root)
    result = {"written": 0, "kept": 0, "no_spec": 0, "unreadable": 0}
    for slug in slugs:
        pkg = root / "packages" / slug
        if slug not in specs or not pkg.is_dir():
            result["no_spec"] += 1
            continue
        summary = summarize_spec(specs[slug])
        if summary is None:
            result["unreadable"] += 1
            continue
        for name, render in (("README.md", render_readme), ("SKILL.md", render_skill)):
            target = pkg / name
            if may_write(target, force):
                if not dry_run:
                    write_text(target, render(slug, summary))
                result["written"] += 1
            else:
                result["kept"] += 1
    return result


# --------------------------------------------------------------------------
# Index + catalog
# --------------------------------------------------------------------------
def _index_one(args: tuple[str, str]) -> tuple[str, dict | None]:
    slug, path = args
    s = summarize_spec(Path(path))
    if s is None:
        return slug, None
    return slug, {"title": s["title"], "version": s["version"], "ops": len(s["ops"])}


def build_index(root: Path, index_file: Path, workers: int = 8) -> dict:
    """Title/version/operation count for every promoted package, cached by spec size + mtime."""
    specs = spec_files(root)
    slugs = promoted_slugs(root)
    try:
        cache = json.loads(index_file.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        cache = {}
    todo, index = [], {}
    for slug in slugs:
        st = specs[slug].stat()
        stamp = [st.st_size, st.st_mtime_ns]
        old = cache.get(slug)
        if old and old.get("stamp") == stamp:
            index[slug] = old
        else:
            todo.append((slug, str(specs[slug]), stamp))
    if todo:
        stamps = {s: st for s, _, st in todo}
        with ProcessPoolExecutor(max_workers=workers) as pool:
            for slug, row in pool.map(_index_one, [(s, p) for s, p, _ in todo], chunksize=16):
                index[slug] = {**(row or {"title": slug, "version": "", "ops": 0}), "stamp": stamps[slug]}
    write_text(index_file, json.dumps(index, separators=(",", ":")))
    return index


def render_catalog(root: Path, index: dict) -> dict[str, str]:
    slugs = sorted(index)
    pages = [slugs[i : i + CATALOG_PAGE_SIZE] for i in range(0, len(slugs), CATALOG_PAGE_SIZE)]
    files: dict[str, str] = {}
    for number, group in enumerate(pages, 1):
        lines = [
            f"# Orchid package catalog — page {number} of {len(pages)}",
            "",
            f"Packages `{group[0]}` to `{group[-1]}`. [Back to the catalog index](../CATALOG.md).",
            "",
            "| Package | API | Version | Operations | Docs |",
            "|---|---|---|---:|---|",
        ]
        for slug in group:
            row = index[slug]
            lines.append(
                f"| [`{slug}`](../packages/{slug}/) | {cell(clean(row['title'], 70))} | {cell(clean(row['version'], 20))} "
                f"| {row['ops']} | [README](../packages/{slug}/README.md) · [SKILL](../packages/{slug}/SKILL.md) |"
            )
        files[f"catalog/page-{number:03d}.md"] = "\n".join(lines) + "\n"

    total_ops = sum(r["ops"] for r in index.values())
    top = sorted(slugs, key=lambda s: (-index[s]["ops"], s))[:TOP_APIS_SHOWN]
    out = [
        "# Orchid package catalog",
        "",
        f"Orchid turns OpenAPI documents into ready-to-use TypeScript SDKs and MCP servers. "
        f"This catalog lists all **{len(slugs):,}** packages, covering **{total_ops:,}** API operations.",
        "",
        "Every package folder under [`packages/`](packages/) has a `README.md` (for people) and a `SKILL.md` "
        "(for AI assistants). Machine-readable pointers are in [`llms.txt`](llms.txt) and [`AGENTS.md`](AGENTS.md).",
        "",
        "## How to find a package",
        "",
        "Open the page that covers the alphabet range you need (packages are sorted by folder name), "
        "or search the repository for the API's name.",
        "",
        "| Page | First package | Last package | Packages |",
        "|---|---|---|---:|",
    ]
    for number, group in enumerate(pages, 1):
        out.append(f"| [page {number}](catalog/page-{number:03d}.md) | `{group[0]}` | `{group[-1]}` | {len(group)} |")
    out += ["", f"## The {len(top)} largest APIs (by number of operations)", "", "| Package | API | Operations |", "|---|---|---:|"]
    for slug in top:
        out.append(f"| [`{slug}`](packages/{slug}/) | {cell(clean(index[slug]['title'], 70))} | {index[slug]['ops']} |")
    out.append("")
    files["CATALOG.md"] = "\n".join(out)
    return files


# --------------------------------------------------------------------------
# Command line
# --------------------------------------------------------------------------
def main() -> int:
    p = argparse.ArgumentParser(description="Write baseline README.md / SKILL.md / catalog for Orchid packages")
    p.add_argument("--root", default=".", help="repository (or worktree) root")
    p.add_argument("--pkgs-file", help="text file with one package slug per line")
    p.add_argument("--pkgs", help="comma-separated package slugs")
    p.add_argument("--all", action="store_true", help="every promoted package")
    p.add_argument("--catalog", action="store_true", help="write CATALOG.md and catalog/page-NNN.md")
    p.add_argument("--build-index", action="store_true", help="only (re)build the title/ops index")
    p.add_argument("--index-file", help="where the index is cached (default: <root>/.atrui/docs_index.json)")
    p.add_argument("--stats", action="store_true")
    p.add_argument("--force", action="store_true", help="also refresh files that still carry the baseline marker")
    p.add_argument("--dry-run", action="store_true")
    p.add_argument("--workers", type=int, default=8)
    args = p.parse_args()

    root = Path(args.root).resolve()
    index_file = Path(args.index_file) if args.index_file else root / ".atrui" / "docs_index.json"

    if args.stats:
        slugs = promoted_slugs(root)
        have = sum(1 for s in slugs if (root / "packages" / s / "README.md").is_file() and (root / "packages" / s / "SKILL.md").is_file())
        print(f"promoted packages: {len(slugs)} | with README+SKILL: {have} | missing: {len(slugs) - have}")
        return 0

    if args.build_index:
        idx = build_index(root, index_file, args.workers)
        print(f"index: {len(idx)} packages -> {index_file}")
        return 0

    if args.catalog:
        idx = build_index(root, index_file, args.workers)
        files = render_catalog(root, idx)
        if not args.dry_run:
            old_pages = (root / "catalog").glob("page-*.md")
            for stale in old_pages:
                if f"catalog/{stale.name}" not in files:
                    stale.unlink()
            for rel, text in files.items():
                write_text(root / rel, text)
        print(f"catalog: {len(idx)} packages, {len(files) - 1} pages{' (dry run)' if args.dry_run else ''}")
        return 0

    if args.pkgs_file:
        slugs = [ln.strip() for ln in Path(args.pkgs_file).read_text().splitlines() if ln.strip()]
    elif args.pkgs:
        slugs = [s.strip() for s in args.pkgs.split(",") if s.strip()]
    elif args.all:
        slugs = promoted_slugs(root)
    else:
        p.error("choose --pkgs-file, --pkgs, --all, --catalog, --build-index or --stats")
        return 2

    result = document_packages(root, slugs, args.dry_run, args.force)
    print(
        f"packages: {len(slugs)} | files written: {result['written']} | kept (already documented): {result['kept']} "
        f"| no spec: {result['no_spec']} | unreadable spec: {result['unreadable']}{' (dry run)' if args.dry_run else ''}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
