#!/usr/bin/env python3
"""Gather everything the documentation site shows into website/content.

Pages written by Savant live in website/docs. This adds the project's own
documents, a catalog of every package and one page per package README, and
points links that leave the site at GitHub. Run it before building the site.
"""
import json
import os
import pathlib
import posixpath
import re
import shutil

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
CONTENT = HERE / "content"
GITHUB = "https://github.com/koryei/Orchid"

# Project documents that become site pages: repository path -> page name.
COPIED = {"docs/EXPERIMENT.md": "experiment", "docs/REPO_MAP.md": "repository-map", "docs/FACTORY_RECEIPT.md": "receipt"}
ORDER = ["index", "quickstart", "packages", "how-it-was-built", "run-report", "run-tooling", "verification", "experiment", "receipt", "repository-map", "catalog"]
PER_PAGE = 500


def rewrite_links(text, source_dir, pages):
    """Keep links between site pages; send every other relative link to GitHub."""
    def replace(match):
        label, target = match.group(1), match.group(2)
        if re.match(r"[a-z]+:|#|/", target):
            return match.group(0)
        path, _, anchor = target.partition("#")
        resolved = posixpath.normpath(posixpath.join(source_dir, path))
        if resolved in pages:
            return f"[{label}]({pages[resolved]})"
        kind = "tree" if (ROOT / resolved).is_dir() else "blob"
        return f"[{label}]({GITHUB}/{kind}/main/{resolved})"
    return re.sub(r"\[([^\]\n]*)\]\(([^)\s]+)\)", replace, text)


def page(path, text, **front):
    path.parent.mkdir(parents=True, exist_ok=True)
    header = "".join(f"{key}: {json.dumps(value)}\n" for key, value in front.items())
    path.write_text(f"---\n{header}---\n\n{text.strip()}\n")


def split_heading(text, fallback):
    match = re.match(r"\s*#\s+(.+)\n", text)
    return (match.group(1).strip(), text[match.end():]) if match else (fallback, text)


def spec_info(slug):
    try:
        spec = json.loads((ROOT / "specs/valid" / f"{slug}.json").read_text())
    except (OSError, ValueError):
        return {}
    info = spec.get("info") or {}
    methods = {"get", "put", "post", "delete", "patch", "head", "options", "trace"}
    operations = sum(1 for item in (spec.get("paths") or {}).values() if isinstance(item, dict) for key in item if key in methods)
    return {"title": " ".join(str(info.get("title") or "").split()), "version": str(info.get("version") or ""), "operations": operations}


def packages():
    """One hidden page per package README, and the facts the catalog needs."""
    found = []
    for directory in sorted((ROOT / "packages").iterdir()):
        readme = directory / "README.md"
        if not readme.is_file():
            continue
        slug = directory.name
        info = spec_info(slug)
        heading, body = split_heading(readme.read_text(errors="replace"), slug)
        title = info.get("title") or heading
        source = f"[Source on GitHub]({GITHUB}/tree/main/packages/{slug})\n\n"
        page(CONTENT / "packages" / f"{slug}.md", source + rewrite_links(body, f"packages/{slug}", {}), title=title, hidden=True, search=False)
        provider = re.sub(r"^(apisguru-apis-|apisguru-)", "", slug).split("-")[0]
        found.append((provider.lower(), title.lower(), slug, title, info.get("version", ""), info.get("operations")))
    return sorted(found)


def catalog(found):
    """The package list, in parts small enough to load quickly."""
    parts = [found[i:i + PER_PAGE] for i in range(0, len(found), PER_PAGE)]
    rows = []
    for number, part in enumerate(parts, 1):
        lines, provider = [], None
        for name, _, slug, title, version, operations in part:
            if name != provider:
                provider = name
                lines.append(f"\n## {provider}\n")
            detail = ", ".join(x for x in [version, f"{operations} operations" if operations else ""] if x)
            lines.append(f"- [{title.replace('[', '(').replace(']', ')')}](../packages/{slug}.md){' · ' + detail if detail else ''}")
        label = f"{part[0][0]} to {part[-1][0]}"
        page(CONTENT / "catalog" / f"part-{number:02}.md", "\n".join(lines), title=f"Packages: {label}", sidebarTitle=label, toc=False)
        rows.append(f"| [{label}](./part-{number:02}.md) | {len(part)} |")
    intro = f"{len(found):,} packages, grouped by the service they talk to.\n\n| Providers | Packages |\n|---|---|\n" + "\n".join(rows)
    page(CONTENT / "catalog" / "index.md", intro, title="Package catalog", description="Every package in Orchid.")
    (CONTENT / "catalog" / "_meta.json").write_text(json.dumps({"title": "Package catalog", "collapsed": True}))


def main():
    shutil.rmtree(CONTENT, ignore_errors=True)
    CONTENT.mkdir(parents=True)
    pages = {path: f"./{name}.md" for path, name in COPIED.items()}
    pages["README.md"] = "./index.md"
    # Written pages link to each other by name, and to project documents either
    # by name or by a path relative to docs/.
    written = sorted((HERE / "docs").glob("*.md"))
    site = {f"docs/{source.name}": f"./{source.name}" for source in written}
    site |= {path: target for path, target in pages.items()}
    site |= {"docs/CATALOG.md": "./catalog/index.md", "CATALOG.md": "./catalog/index.md", "docs/catalog/index.md": "./catalog/index.md"}
    for source in written:
        (CONTENT / source.name).write_text(rewrite_links(source.read_text(), "docs", site))
    for path, name in COPIED.items():
        heading, body = split_heading((ROOT / path).read_text(), name)
        page(CONTENT / f"{name}.md", rewrite_links(body, os.path.dirname(path), pages), title=heading)
    found = packages()
    catalog(found)
    # Thousands of package pages are reached from the catalog, not the sidebar.
    (CONTENT / "_meta.json").write_text(json.dumps({"order": ORDER, "hidden": ["packages"]}))
    print(f"collected {len(found):,} package pages")


if __name__ == "__main__":
    main()
