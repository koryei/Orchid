#!/usr/bin/env python3
"""
verify_docs.py — the acceptance gate for every ticket in the Final Polish & Docs wave.

It exits 0 only when the documentation really is in the state the ticket asked for,
and otherwise prints each problem on its own line so the worker knows what to fix.

Targets
-------
  --target packages --pkgs-file F   every listed package has a valid README.md + SKILL.md
  --target polished --pkg SLUG      one package whose docs were verified and improved by a worker
  --target readme                   the root README.md
  --target agents                   AGENTS.md
  --target llms                     llms.txt
  --target catalog                  CATALOG.md and catalog/page-NNN.md
  --target packages-json            packages.json (machine-readable index of every package)
  --target llms-full                llms-full.txt (one entry per package)
  --target launcher                 scripts/orchid-mcp.ts really serves a few packages over MCP
  --target site                     docs-site/ + build script + GitHub Pages workflow
  --target hygiene                  no stray scratch files left in the repository
  --target receipt                  the README's final-receipt block is fresh (see --max-age-min)
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from gen_package_docs import (  # noqa: E402  (shared helpers live next to this file)
    BASELINE_MARK,
    POLISHED_MARK,
    promoted_slugs,
    spec_files,
    summarize_spec,
)

# TODO/FIXME/TBD only count in capitals, so an API legitimately called "Todo" is not flagged.
PLACEHOLDER_RE = re.compile(r"\b(TODO|FIXME|TBD)\b|(?i:lorem ipsum|\[placeholder\]|<placeholder>)")
LINK_RE = re.compile(r"\]\(([^)\s#]+)(?:#[^)]*)?\)")
RECEIPT_START, RECEIPT_END = "<!-- RECEIPT:START -->", "<!-- RECEIPT:END -->"
GITHUB_PREFIX = re.compile(r"^https://github\.com/koryei/Orchid/(?:blob|tree)/main/(.+)$")


def read(path: Path) -> str | None:
    try:
        return path.read_text(encoding="utf-8")
    except OSError:
        return None


def placeholders(text: str) -> list[str]:
    return sorted({m.group(0) for m in PLACEHOLDER_RE.finditer(text)})


# The four root documents are written at the same time by different workers, so while they are
# being written a link from one to another may point at a file that does not exist yet. Those
# links are accepted by the per-file gates and checked strictly by the final receipt gate.
SIBLING_DOCS = {"packages", "README.md", "AGENTS.md", "CATALOG.md", "llms.txt", "llms-full.txt", "packages.json", "catalog", "docs", "docs-site", "scripts"}


def is_sibling(root: Path, path: Path) -> bool:
    try:
        return path.resolve().relative_to(root).parts[0] in SIBLING_DOCS
    except (ValueError, IndexError):
        return False


def broken_relative_links(root: Path, base: Path, text: str, strict: bool = False) -> list[str]:
    bad = []
    for target in LINK_RE.findall(text):
        if re.match(r"^[a-z][a-z0-9+.-]*:", target, re.I):  # http:, https:, mailto: ...
            continue
        resolved = (base.parent / target).resolve()
        if not resolved.exists() and (strict or not is_sibling(root, resolved)):
            bad.append(target)
    return sorted(set(bad))


# --------------------------------------------------------------------------
# Per-package checks
# --------------------------------------------------------------------------
def check_package(root: Path, slug: str, specs: dict[str, Path], polished: bool) -> list[str]:
    problems: list[str] = []
    pkg = root / "packages" / slug
    readme, skill = read(pkg / "README.md"), read(pkg / "SKILL.md")
    if readme is None:
        problems.append(f"{slug}: README.md is missing")
    if skill is None:
        problems.append(f"{slug}: SKILL.md is missing")
    if readme is None or skill is None:
        return problems

    if not 300 <= len(readme) <= 60_000:
        problems.append(f"{slug}: README.md is {len(readme)} bytes (must be 300 to 60,000)")
    if not readme.lstrip().startswith("# "):
        problems.append(f"{slug}: README.md must start with a '# Title' line")
    if not 300 <= len(skill) <= 40_000:
        problems.append(f"{slug}: SKILL.md is {len(skill)} bytes (must be 300 to 40,000)")

    front = re.match(r"^---\n(.*?)\n---\n", skill, re.S)
    if not front:
        problems.append(f"{slug}: SKILL.md must begin with a --- frontmatter block")
    else:
        name = re.search(r"^name:\s*(.+)$", front.group(1), re.M)
        desc = re.search(r"^description:\s*(.+)$", front.group(1), re.M)
        if not name or not re.fullmatch(r"[a-z0-9-]{1,64}", name.group(1).strip()):
            problems.append(f"{slug}: SKILL.md frontmatter needs name: using only a-z, 0-9 and - (max 64 chars)")
        if not desc or not 40 <= len(desc.group(1).strip()) <= 1024:
            problems.append(f"{slug}: SKILL.md frontmatter needs a description: of 40 to 1,024 characters")

    # An API that is genuinely about placeholder text (a "lorem ipsum" generator) names it in its own
    # OpenAPI document; repeating that phrase is accurate, not unfinished work.
    spec_path = specs.get(slug)
    spec_text = (read(spec_path) or "").lower() if spec_path else ""
    for label, text in (("README.md", readme), ("SKILL.md", skill)):
        found = [word for word in placeholders(text) if word.lower() not in spec_text]
        if found:
            problems.append(f"{slug}: {label} contains placeholder text: {', '.join(found)}")

    if polished:
        if POLISHED_MARK not in readme or BASELINE_MARK in readme:
            problems.append(f"{slug}: after verifying the docs, replace the baseline marker in README.md with {POLISHED_MARK}")

    problems += check_package_sections(slug, readme, skill)

    spec_path = specs.get(slug)
    summary = summarize_spec(spec_path) if spec_path else None
    if summary is None:
        problems.append(f"{slug}: cannot read its OpenAPI document, so the docs cannot be checked")
        return problems
    n = len(summary["ops"])
    if not re.search(rf"\b{n}\b", readme):
        problems.append(f"{slug}: README.md never mentions the operation count ({n})")
    if polished:
        mentioned = sum(1 for _m, route, op_id, _s in summary["ops"] if (op_id and op_id in readme) or route in readme)
        if mentioned < min(3, n):
            problems.append(f"{slug}: polished README.md should mention at least {min(3, n)} real operations (found {mentioned})")
    return problems


JSON_BLOCK_RE = re.compile(r"```json\n(.*?)\n```", re.S)
REQUIRED_README_SECTIONS = ("## Quick start", "## Authentication", "## MCP server", "## Verified statistics")
MCP_CLIENT_FILES = (".mcp.json", ".cursor/mcp.json", "opencode.json")


def check_package_sections(slug: str, readme: str, skill: str) -> list[str]:
    """Every package README must carry usage, auth, MCP configs and measured stats; SKILL.md its machine-readable facts."""
    problems = []
    for heading in REQUIRED_README_SECTIONS:
        if heading not in readme:
            problems.append(f"{slug}: README.md needs a '{heading}' section")
    if not re.search(r"```(?:ts|typescript)\n(?:(?!\n```).)*?\bimport\b.*?\n```", readme, re.S):
        problems.append(f"{slug}: README.md needs a ```ts usage example that contains an import")
    blocks = JSON_BLOCK_RE.findall(readme)
    parsed = 0
    for block in blocks:
        try:
            json.loads(block)
            parsed += 1
        except ValueError as exc:
            problems.append(f"{slug}: a ```json block in README.md is not valid JSON ({exc})")
    if parsed < 3:
        problems.append(f"{slug}: README.md needs MCP JSON configuration for Claude, Cursor and OpenCode (found {parsed} valid json blocks)")
    for name in MCP_CLIENT_FILES:
        if name not in readme:
            problems.append(f"{slug}: README.md must show the {name} configuration")
    if "Operation parity" not in readme or "Gzipped bundle" not in readme:
        problems.append(f"{slug}: README.md's statistics table needs 'Operation parity' and 'Gzipped bundle' rows")
    facts = JSON_BLOCK_RE.findall(skill.split("## Facts", 1)[1]) if "## Facts" in skill else []
    try:
        data = json.loads(facts[0]) if facts else None
    except ValueError:
        data = None
    if not isinstance(data, dict) or "mcp_launch" not in data or "operations" not in data:
        problems.append(f"{slug}: SKILL.md needs a '## Facts' section with a valid json block (operations, mcp_launch, ...)")
    return problems


# --------------------------------------------------------------------------
# Root-file checks
# --------------------------------------------------------------------------
def check_readme(root: Path) -> list[str]:
    text = read(root / "README.md")
    if text is None:
        return ["README.md is missing"]
    problems = []
    if len(text) < 3000:
        problems.append(f"README.md is only {len(text)} bytes; it should be a complete introduction (at least 3,000)")
    if not text.lstrip().startswith("# "):
        problems.append("README.md must start with a '# Title' line")
    if "Orchid" not in text[:600]:
        problems.append("the first 600 characters of README.md must name Orchid")
    if text.count(RECEIPT_START) != 1 or text.count(RECEIPT_END) != 1 or text.find(RECEIPT_START) > text.find(RECEIPT_END):
        problems.append(f"README.md needs exactly one {RECEIPT_START} ... {RECEIPT_END} block for the final receipt")
    for must in ("5 / 50 / 5", "CATALOG.md", "llms.txt", "AGENTS.md", "koryei.github.io/Orchid"):
        if must not in text:
            problems.append(f"README.md must mention {must}")
    if len(re.findall(r"^## ", text, re.M)) < 5:
        problems.append("README.md should have at least 5 sections (## headings)")
    found = placeholders(text)
    if found:
        problems.append(f"README.md contains placeholder text: {', '.join(found)}")
    bad = broken_relative_links(root, root / "README.md", text)
    if bad:
        problems.append(f"README.md has links to files that do not exist: {', '.join(bad[:10])}")
    return problems


def check_agents(root: Path) -> list[str]:
    text = read(root / "AGENTS.md")
    if text is None:
        return ["AGENTS.md is missing"]
    problems = []
    if len(text) < 2000:
        problems.append(f"AGENTS.md is only {len(text)} bytes (at least 2,000 expected)")
    headings = " ".join(re.findall(r"^#{1,3} (.+)$", text, re.M)).lower()
    for word in ("overview", "layout", "command", "convention", "verif"):
        if word not in headings:
            problems.append(f"AGENTS.md needs a heading that covers '{word}'")
    found = placeholders(text)
    if found:
        problems.append(f"AGENTS.md contains placeholder text: {', '.join(found)}")
    bad = broken_relative_links(root, root / "AGENTS.md", text)
    if bad:
        problems.append(f"AGENTS.md has links to files that do not exist: {', '.join(bad[:10])}")
    return problems


def check_llms(root: Path) -> list[str]:
    text = read(root / "llms.txt")
    if text is None:
        return ["llms.txt is missing"]
    problems = []
    lines = text.splitlines()
    if not lines or not lines[0].startswith("# "):
        problems.append("llms.txt must start with '# Name' (llmstxt.org format)")
    if not any(ln.startswith("> ") for ln in lines[:8]):
        problems.append("llms.txt needs a '> one-sentence summary' block right after the title")
    if len(re.findall(r"^## ", text, re.M)) < 2:
        problems.append("llms.txt needs at least two '## Section' headings")
    entries = re.findall(r"^- \[[^\]]+\]\(([^)\s]+)\)", text, re.M)
    if len(entries) < 8:
        problems.append(f"llms.txt lists {len(entries)} links (at least 8 expected, written as '- [name](url): note')")
    for url in entries:
        m = GITHUB_PREFIX.match(url)
        rel = m.group(1) if m else (None if re.match(r"^[a-z][a-z0-9+.-]*:", url, re.I) else url)
        if rel is not None and not (root / rel.rstrip("/")).exists() and not is_sibling(root, root / rel.rstrip("/")):
            problems.append(f"llms.txt links to a path that does not exist: {rel}")
    found = placeholders(text)
    if found:
        problems.append(f"llms.txt contains placeholder text: {', '.join(found)}")
    return problems


def check_catalog(root: Path) -> list[str]:
    text = read(root / "CATALOG.md")
    if text is None:
        return ["CATALOG.md is missing"]
    problems = []
    pages = sorted((root / "catalog").glob("page-*.md"))
    if not pages:
        return ["catalog/page-NNN.md files are missing"]
    listed: dict[str, int] = {}
    for page in pages:
        if f"catalog/{page.name}" not in text:
            problems.append(f"CATALOG.md does not link to catalog/{page.name}")
        for slug in re.findall(r"^\| \[`([^`]+)`\]\(\.\./packages/", page.read_text(encoding="utf-8"), re.M):
            listed[slug] = listed.get(slug, 0) + 1
    expected = set(promoted_slugs(root))
    missing, extra = sorted(expected - set(listed)), sorted(set(listed) - expected)
    dupes = sorted(s for s, c in listed.items() if c > 1)
    if missing:
        problems.append(f"{len(missing)} packages are missing from the catalog, e.g. {', '.join(missing[:5])}")
    if extra:
        problems.append(f"{len(extra)} catalog rows point to packages that do not exist, e.g. {', '.join(extra[:5])}")
    if dupes:
        problems.append(f"{len(dupes)} packages are listed twice, e.g. {', '.join(dupes[:5])}")
    if f"{len(expected):,}" not in text:
        problems.append(f"CATALOG.md must state the package count ({len(expected):,})")
    return problems


def check_packages_json(root: Path) -> list[str]:
    text = read(root / "packages.json")
    if text is None:
        return ["packages.json is missing"]
    try:
        data = json.loads(text)
    except ValueError as exc:
        return [f"packages.json is not valid JSON ({exc})"]
    entries = data.get("packages") if isinstance(data, dict) else None
    if not isinstance(entries, list) or not entries:
        return ["packages.json needs a non-empty 'packages' list"]
    problems = []
    expected = set(promoted_slugs(root))
    slugs = [e.get("slug") for e in entries if isinstance(e, dict)]
    if data.get("count") != len(entries):
        problems.append(f"packages.json says count={data.get('count')} but lists {len(entries)} packages")
    missing, extra = sorted(expected - set(slugs)), sorted(set(slugs) - expected)
    if missing:
        problems.append(f"{len(missing)} packages are missing from packages.json, e.g. {', '.join(missing[:5])}")
    if extra:
        problems.append(f"{len(extra)} packages.json entries have no package folder, e.g. {', '.join(extra[:5])}")
    if len(set(slugs)) != len(slugs):
        problems.append("packages.json lists some package twice")
    required = ("slug", "name", "title", "operations", "readme", "skill", "mcp_launch")
    bad = [e.get("slug", "?") for e in entries if isinstance(e, dict) and any(k not in e for k in required)]
    if bad:
        problems.append(f"{len(bad)} packages.json entries lack one of {', '.join(required)}, e.g. {bad[0]}")
    return problems


def check_llms_full(root: Path) -> list[str]:
    text = read(root / "llms-full.txt")
    if text is None:
        return ["llms-full.txt is missing"]
    problems = []
    if not text.startswith("# "):
        problems.append("llms-full.txt must start with '# Name'")
    listed = set(re.findall(r"^## .+ \(`([^`]+)`\)$", text, re.M))
    expected = set(promoted_slugs(root))
    missing = sorted(expected - listed)
    if missing:
        problems.append(f"{len(missing)} packages have no entry in llms-full.txt, e.g. {', '.join(missing[:5])}")
    found = placeholders(text)
    if found:
        problems.append(f"llms-full.txt contains placeholder text: {', '.join(found)}")
    return problems


def check_launcher(root: Path) -> list[str]:
    """Starts the MCP launcher on a few real packages and talks to it like an assistant would."""
    import shutil
    import subprocess

    script = root / "scripts" / "orchid-mcp.ts"
    if not script.is_file():
        return ["scripts/orchid-mcp.ts is missing"]
    bun = shutil.which("bun") or str(Path.home() / ".bun" / "bin" / "bun")
    slugs = promoted_slugs(root)
    if not slugs:
        return ["no packages to test the launcher with"]
    sample = slugs[:: max(1, len(slugs) // 3)][:3]
    problems = []
    for slug in sample:
        messages = "\n".join([
            json.dumps({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2024-11-05"}}),
            json.dumps({"jsonrpc": "2.0", "id": 2, "method": "tools/list"}),
        ]) + "\n"
        try:
            res = subprocess.run([bun, "run", str(script), slug], input=messages, capture_output=True, text=True, timeout=60, cwd=str(root))
        except (OSError, subprocess.SubprocessError) as exc:
            problems.append(f"launcher could not run for {slug}: {exc}")
            continue
        replies = [json.loads(line) for line in res.stdout.splitlines() if line.startswith("{")]
        listed = next((r["result"]["tools"] for r in replies if r.get("id") == 2 and "result" in r), None)
        if not listed:
            problems.append(f"launcher returned no tools for {slug}: {(res.stderr or res.stdout)[:200].strip()}")
    return problems


def check_site(root: Path) -> list[str]:
    problems = []
    config = read(root / "docs-site" / "docs.config.json")
    if config is None:
        problems.append("docs-site/docs.config.json is missing")
    else:
        try:
            cfg = json.loads(config)
            if not cfg.get("name"):
                problems.append("docs-site/docs.config.json needs a name")
        except ValueError as exc:
            problems.append(f"docs-site/docs.config.json is not valid JSON ({exc})")
    for rel in ("scripts/build_docs_site.py", ".github/workflows/docs-pages.yml", "docs-site/docs/index.md"):
        if not (root / rel).is_file():
            problems.append(f"{rel} is missing")
    workflow = read(root / ".github" / "workflows" / "docs-pages.yml") or ""
    for must in ("mdx-new/app", "deploy-pages", "build_docs_site.py"):
        if workflow and must not in workflow:
            problems.append(f".github/workflows/docs-pages.yml must reference {must}")
    return problems


def check_hygiene(root: Path) -> list[str]:
    from hygiene_sweep import find_stray

    stray = find_stray(root)
    return [f"stray scratch file: {path}" for path in stray]


def check_receipt(root: Path, max_age_min: float) -> list[str]:
    text = read(root / "README.md")
    if text is None:
        return ["README.md is missing"]
    start, end = text.find(RECEIPT_START), text.find(RECEIPT_END)
    if start < 0 or end < start:
        return [f"README.md has no {RECEIPT_START} ... {RECEIPT_END} block"]
    block = text[start:end]
    problems = []
    for must in ("Shadow", "Tokens", "Commits"):
        if must not in block:
            problems.append(f"the receipt block is missing its '{must}' line; run stamp_receipt.py again")
    saved = read(root / "docs" / "FACTORY_RECEIPT.md")
    if saved is None or "Commits" not in saved:
        problems.append("docs/FACTORY_RECEIPT.md is missing or incomplete; run stamp_receipt.py")
    bad = broken_relative_links(root, root / "README.md", text, strict=True)
    if bad:
        problems.append(f"README.md links to files that still do not exist: {', '.join(bad[:10])}")
    snap = re.search(r"<!-- snapshot-epoch: (\d+) -->", block)
    if not snap:
        problems.append("the receipt block has no snapshot-epoch stamp; run stamp_receipt.py")
    else:
        age_min = (time.time() - int(snap.group(1))) / 60.0
        if age_min > max_age_min:
            problems.append(f"the receipt block is {age_min:.0f} minutes old (limit {max_age_min:.0f}); run stamp_receipt.py")
    return problems


# --------------------------------------------------------------------------
def main() -> int:
    p = argparse.ArgumentParser(description="Acceptance gate for the Final Polish & Docs wave")
    p.add_argument("--root", default=".")
    p.add_argument("--target", required=True, choices=["packages", "polished", "readme", "agents", "llms", "catalog", "receipt", "packages-json", "llms-full", "launcher", "site", "hygiene"])
    p.add_argument("--pkgs-file")
    p.add_argument("--pkg")
    p.add_argument("--max-age-min", type=float, default=20.0)
    args = p.parse_args()
    root = Path(args.root).resolve()

    if args.target in ("packages", "polished"):
        specs = spec_files(root)
        if args.target == "packages":
            if not args.pkgs_file:
                p.error("--pkgs-file is required for --target packages")
            slugs = [ln.strip() for ln in Path(args.pkgs_file).read_text().splitlines() if ln.strip()]
        else:
            if not args.pkg:
                p.error("--pkg is required for --target polished")
            slugs = [args.pkg]
        problems = [m for s in slugs for m in check_package(root, s, specs, polished=args.target == "polished")]
    else:
        problems = {
            "readme": lambda: check_readme(root),
            "agents": lambda: check_agents(root),
            "llms": lambda: check_llms(root),
            "catalog": lambda: check_catalog(root),
            "packages-json": lambda: check_packages_json(root),
            "llms-full": lambda: check_llms_full(root),
            "launcher": lambda: check_launcher(root),
            "site": lambda: check_site(root),
            "hygiene": lambda: check_hygiene(root),
            "receipt": lambda: check_receipt(root, args.max_age_min),
        }[args.target]()

    if problems:
        print(f"DOCS CHECK FAILED ({len(problems)} problem{'s' if len(problems) != 1 else ''}):")
        for line in problems[:40]:
            print(f"  - {line}")
        if len(problems) > 40:
            print(f"  ... and {len(problems) - 40} more")
        return 1
    print(f"docs check passed: {args.target}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
