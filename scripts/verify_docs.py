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
SIBLING_DOCS = {"README.md", "AGENTS.md", "CATALOG.md", "llms.txt", "catalog", "docs"}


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

    for label, text in (("README.md", readme), ("SKILL.md", skill)):
        found = placeholders(text)
        if found:
            problems.append(f"{slug}: {label} contains placeholder text: {', '.join(found)}")

    if polished:
        if POLISHED_MARK not in readme or BASELINE_MARK in readme:
            problems.append(f"{slug}: after verifying the docs, replace the baseline marker in README.md with {POLISHED_MARK}")

    spec_path = specs.get(slug)
    summary = summarize_spec(spec_path) if spec_path else None
    if summary is None:
        problems.append(f"{slug}: cannot read its OpenAPI document, so the docs cannot be checked")
        return problems
    n = len(summary["ops"])
    if not re.search(rf"\b{n}\b", readme):
        problems.append(f"{slug}: README.md never mentions the operation count ({n})")
    if polished:
        if not re.search(r"```(?:ts|typescript)\n[^`]*\bimport\b[^`]*```", readme):
            problems.append(f"{slug}: polished README.md needs a ```ts usage example that contains an import")
        mentioned = sum(1 for _m, route, op_id, _s in summary["ops"] if (op_id and op_id in readme) or route in readme)
        if mentioned < min(3, n):
            problems.append(f"{slug}: polished README.md should mention at least {min(3, n)} real operations (found {mentioned})")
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
    for must in ("5 / 50 / 5", "CATALOG.md", "llms.txt", "AGENTS.md"):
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
    p.add_argument("--target", required=True, choices=["packages", "polished", "readme", "agents", "llms", "catalog", "receipt"])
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
