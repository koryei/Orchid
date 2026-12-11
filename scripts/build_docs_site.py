#!/usr/bin/env python3
"""
build_docs_site.py - assembles the Orchid documentation site project.

The site is built with MDX.new (https://github.com/mdx-new/app). It reads a plain folder of
Markdown pages, so this script gathers everything into one such folder:

  * the hand-written pages in docs-site/docs  (overview, getting started, MCP launcher, ...)
  * one page per package, taken from that package's own README.md
  * the package catalog, taken from CATALOG.md and catalog/page-NNN.md
  * the agent guide (AGENTS.md) and the live factory receipt (from the root README.md)

Nothing in the repository is changed: the finished project is written to docs-site/build/project,
which MDX.new then turns into the website:

    python3 scripts/build_docs_site.py
    pnpm cli build --root <path>/docs-site/build/project --base /Orchid     (run inside mdx-new/app)

Because every page is generated from the package READMEs, the site can never disagree with them.
"""
from __future__ import annotations

import argparse
import json
import posixpath
import re
import shutil
import sys
from collections import defaultdict
from pathlib import Path

REPO_URL = "https://github.com/koryei/Orchid"
PREFIX = "apisguru-apis-"
RECEIPT_START, RECEIPT_END = "<!-- RECEIPT:START -->", "<!-- RECEIPT:END -->"
LINK_RE = re.compile(r"(\]\()([^)\s]+)(\))")
BASELINE_COMMENT_RE = re.compile(r"^<!-- orchid-docs: [^>]*-->\n?", re.M)
LEADING_QUOTE_RE = re.compile(r"\A(?:>[^\n]*\n)+\n*")


# ----------------------------------------------------------------------------
# Small helpers
# ----------------------------------------------------------------------------
def front_matter(**fields: object) -> str:
    """YAML front matter. JSON strings are valid YAML, so quoting is always safe."""
    lines = ["---"] + [f"{key}: {json.dumps(value, ensure_ascii=False)}" for key, value in fields.items()] + ["---", ""]
    return "\n".join(lines)


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-") or "x"


def write(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


def split_title(markdown: str, fallback: str) -> tuple[str, str]:
    """Return (the first '# Title', the rest). The site shows the title itself, so the line is removed."""
    lines = markdown.splitlines()
    for index, line in enumerate(lines):
        if line.startswith("# "):
            return line[2:].strip(), "\n".join(lines[:index] + lines[index + 1 :]).lstrip("\n")
        if line.strip():
            break
    return fallback, markdown


# ----------------------------------------------------------------------------
# Where every source file ends up on the site
# ----------------------------------------------------------------------------
class SiteMap:
    """Knows the site address of each package page so links between documents can be rewritten."""

    def __init__(self, slugs: list[str]) -> None:
        self.pages: dict[str, str] = {}  # package slug -> docs path such as packages/a/amazonaws-com/amp-2020.md
        used: set[str] = set()
        for slug in sorted(slugs):
            name = slugify(slug.removeprefix(PREFIX))
            provider = slugify(slug.removeprefix(PREFIX).split("-", 1)[0])
            letter = provider[0] if provider[0].isalpha() else "0-9"
            path = f"packages/{letter}/{provider}/{name}.md"
            suffix = 2
            while path in used:  # two slugs that differ only in punctuation
                path = f"packages/{letter}/{provider}/{name}-{suffix}.md"
                suffix += 1
            used.add(path)
            self.pages[slug] = path

    def target_for(self, repo_path: str) -> str | None:
        """The docs path for a repository path, or None when the file is not part of the site."""
        parts = repo_path.strip("/").split("/")
        if repo_path.strip("/") in ("", "README.md"):
            return "index.md"
        if parts == ["CATALOG.md"]:
            return "catalog/index.md"
        if parts == ["AGENTS.md"]:
            return "agents.md"
        if len(parts) == 2 and parts[0] == "catalog" and parts[1].endswith(".md"):
            return repo_path
        if parts == ["packages"]:
            return "packages/index.md"
        if len(parts) >= 2 and parts[0] == "packages" and parts[1] in self.pages:
            if len(parts) == 2 or parts[2] == "README.md":
                return self.pages[parts[1]]
        return None

    def rewrite_links(self, text: str, source_repo_path: str, source_docs_path: str) -> str:
        source_dir = posixpath.dirname(source_repo_path)
        docs_dir = posixpath.dirname(source_docs_path)

        def fix(match: re.Match[str]) -> str:
            target = match.group(2)
            if re.match(r"^([a-z][a-z0-9+.-]*:|#|/)", target, re.I):
                return match.group(0)
            path, _, anchor = target.partition("#")
            resolved = posixpath.normpath(posixpath.join(source_dir, path)) if path else source_repo_path
            if resolved == ".":
                resolved = ""
            site_path = self.target_for(resolved)
            if site_path is not None:
                link = posixpath.relpath(site_path, docs_dir or ".")
            else:
                kind = "tree" if (path.endswith("/") or "." not in posixpath.basename(resolved)) else "blob"
                link = f"{REPO_URL}/{kind}/main/{resolved}".rstrip("/")
            return f"{match.group(1)}{link}{'#' + anchor if anchor else ''}{match.group(3)}"

        return LINK_RE.sub(fix, text)


# ----------------------------------------------------------------------------
# Page builders
# ----------------------------------------------------------------------------
def build_package_pages(repo: Path, out_docs: Path, site: SiteMap, index: dict[str, dict]) -> dict[str, list[str]]:
    by_letter: dict[str, list[str]] = defaultdict(list)
    for slug, docs_path in site.pages.items():
        readme = repo / "packages" / slug / "README.md"
        if not readme.is_file():
            continue
        meta = index.get(slug, {})
        title, body = split_title(readme.read_text(encoding="utf-8"), meta.get("title") or slug)
        body = BASELINE_COMMENT_RE.sub("", body)
        body = LEADING_QUOTE_RE.sub("", body.lstrip("\n"), count=1)  # the site shows the description under the title already
        body = site.rewrite_links(body, f"packages/{slug}/README.md", docs_path)
        version = meta.get("version")
        provider = docs_path.split("/")[2]
        head = front_matter(
            title=title,
            sidebarTitle=f"{title} {version}".strip() if version else title,
            description=(meta.get("description") or f"TypeScript SDK and MCP tools for {title}.").strip()[:300],
            tags=["package", provider],
        )
        tail = (
            "\n\n---\n\n"
            f"Source: [`packages/{slug}`]({REPO_URL}/tree/main/packages/{slug}) · "
            f"[SKILL.md for AI assistants]({REPO_URL}/blob/main/packages/{slug}/SKILL.md) · "
            f"[OpenAPI document]({REPO_URL}/blob/main/specs/valid/{slug}.json)\n"
        )
        write(out_docs / docs_path, head + body.rstrip() + tail)
        by_letter[docs_path.split("/")[1]].append(slug)
    return by_letter


def build_packages_index(out_docs: Path, site: SiteMap, built: set[str], count: int, operations: int) -> None:
    counts: dict[str, int] = defaultdict(int)
    for slug in built:
        counts[site.pages[slug].split("/")[1]] += 1
    rows = "\n".join(f"| **{letter.upper()}** | {total:,} |" for letter, total in sorted(counts.items()))
    text = (
        front_matter(title="All packages", description=f"Every one of the {count:,} Orchid packages, grouped by first letter and provider.")
        + f"Orchid has **{count:,} packages** covering **{operations:,} operations**. Open a letter in the sidebar, or use the search box at the top.\n\n"
        "| Letter | Packages |\n|---|---:|\n" + rows + "\n\n"
        "For a table with versions, operation counts and sizes, open the [catalog](../catalog/index.md).\n"
    )
    write(out_docs / "packages" / "index.md", text)


def build_catalog(repo: Path, out_docs: Path, site: SiteMap) -> None:
    sources = [repo / "CATALOG.md"] + sorted((repo / "catalog").glob("page-*.md"))
    for source in sources:
        if not source.is_file():
            continue
        repo_path = source.relative_to(repo).as_posix()
        docs_path = site.target_for(repo_path)
        if docs_path is None:
            continue
        title, body = split_title(source.read_text(encoding="utf-8"), "Orchid package catalog")
        body = site.rewrite_links(body, repo_path, docs_path)
        if repo_path == "CATALOG.md":
            head = front_matter(
                title="Package catalog",
                sidebarTitle="Overview",
                description="Every Orchid package with its version, operation count and download size.",
            )
        else:
            number = re.search(r"page (\d+) of (\d+)", title)
            names = re.findall(r"`([^`]+)`", body.split("\n", 1)[0])
            span = f"Packages {names[0].removeprefix(PREFIX)} to {names[1].removeprefix(PREFIX)}." if len(names) >= 2 else title
            head = front_matter(
                title=f"Catalog page {number.group(1)} of {number.group(2)}" if number else title,
                sidebarTitle=f"Page {number.group(1)}" if number else title,
                description=span,
            )
        write(out_docs / docs_path, head + body)
    write(out_docs / "catalog" / "_meta.json", json.dumps({"title": "Catalog"}, indent=2) + "\n")


def build_agents_page(repo: Path, out_docs: Path, site: SiteMap) -> None:
    source = repo / "AGENTS.md"
    if not source.is_file():
        return
    title, body = split_title(source.read_text(encoding="utf-8"), "AGENTS.md")
    body = site.rewrite_links(body, "AGENTS.md", "agents.md")
    write(out_docs / "agents.md", front_matter(title="Agent guide (AGENTS.md)", description="How to work in the Orchid repository and how to use a package.", pageType="reference") + body)


def build_receipt_page(repo: Path, out_docs: Path, site: SiteMap, fallback: str) -> None:
    """The live receipt lives in the root README between two comment markers."""
    readme = repo / "README.md"
    text = readme.read_text(encoding="utf-8") if readme.is_file() else ""
    start, end = text.find(RECEIPT_START), text.find(RECEIPT_END)
    if start < 0 or end < start:
        write(out_docs / "factory-receipt.md", fallback)
        return
    block = text[start + len(RECEIPT_START) : end].strip()
    block = site.rewrite_links(block, "README.md", "factory-receipt.md")
    intro = (
        "This is the measured result of the run that produced Orchid, copied from the repository's "
        "[README](" + REPO_URL + "#readme) when this site was built. The goal was **5 / 50 / 5**: "
        "$5,000 of compute value, 50 billion tokens and 5,000 verified commits.\n\n"
    )
    write(out_docs / "factory-receipt.md", front_matter(title="Factory receipt", description="The measured 5 / 50 / 5 result of the Orchid run.") + intro + block + "\n")


# ----------------------------------------------------------------------------
# Main
# ----------------------------------------------------------------------------
def load_index(repo: Path) -> tuple[dict[str, dict], int, int]:
    path = repo / "packages.json"
    if not path.is_file():
        slugs = [p.name for p in (repo / "packages").iterdir() if (p / "README.md").is_file()]
        return {}, len(slugs), 0
    data = json.loads(path.read_text(encoding="utf-8"))
    return {item["slug"]: item for item in data["packages"]}, int(data["count"]), int(data["operations"])


def main() -> int:
    parser = argparse.ArgumentParser(description="Assemble the MDX.new project for the Orchid documentation site")
    parser.add_argument("--repo", default=".", help="repository root")
    parser.add_argument("--site", default="docs-site", help="site source folder, relative to the repository")
    parser.add_argument("--out", default=None, help="where to write the project (default: <site>/build/project)")
    parser.add_argument("--limit", type=int, default=0, help="only the first N packages (for testing)")
    args = parser.parse_args()

    repo = Path(args.repo).resolve()
    site_dir = repo / args.site
    out = Path(args.out).resolve() if args.out else site_dir / "build" / "project"
    if not (site_dir / "docs.config.json").is_file():
        print(f"build_docs_site: {site_dir}/docs.config.json is missing", file=sys.stderr)
        return 1

    index, count, operations = load_index(repo)
    slugs = sorted(p.name for p in (repo / "packages").iterdir() if (p / "README.md").is_file())
    if args.limit:
        slugs = slugs[: args.limit]
    site = SiteMap(slugs)

    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    out_docs = out / "docs"
    for name in ("docs.config.json", "theme.json"):
        if (site_dir / name).is_file():
            shutil.copy2(site_dir / name, out / name)
    if (site_dir / "brand").is_dir():
        shutil.copytree(site_dir / "brand", out / "brand")

    # Hand-written pages: fill in the live numbers.
    fallback = (site_dir / "docs" / "factory-receipt.md").read_text(encoding="utf-8") if (site_dir / "docs" / "factory-receipt.md").is_file() else ""
    tokens = {"@@PACKAGES@@": f"{count:,}", "@@OPERATIONS@@": f"{operations:,}"}
    for source in (site_dir / "docs").rglob("*"):
        if source.is_file():
            text = source.read_text(encoding="utf-8") if source.suffix in {".md", ".json"} else None
            target = out_docs / source.relative_to(site_dir / "docs")
            if text is None:
                target.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(source, target)
                continue
            for token, value in tokens.items():
                text = text.replace(token, value)
            write(target, text)

    by_letter = build_package_pages(repo, out_docs, site, index)
    built = {slug for group in by_letter.values() for slug in group}
    build_packages_index(out_docs, site, built, count, operations)
    build_catalog(repo, out_docs, site)
    if not (out_docs / "catalog" / "index.md").is_file():
        # The catalog is written late in the run; until then say so rather than leave dead links.
        write(
            out_docs / "catalog" / "index.md",
            front_matter(title="Package catalog", sidebarTitle="Overview", description="The list of every Orchid package.")
            + "The catalog is generated near the end of the run. Until it is published, use the search box at the top or the "
            "[list of all packages](../packages/index.md).\n",
        )
    build_agents_page(repo, out_docs, site)
    build_receipt_page(repo, out_docs, site, fallback)

    print(f"build_docs_site: {len(built)} package pages, project written to {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
