#!/usr/bin/env python3
"""
package_facts.py - everything the documentation generator needs to know about one package
that is NOT in its OpenAPI document.

Two sources, each used for what it is good at:

  * Bun (scripts/package_facts.ts) loads the package for real and reports what it
    exports: the client class, the example methods, how many endpoints and MCP tools
    exist. Running the code is the only reliable way, because the generated packages
    are not all shaped the same.
  * The TypeScript source is read for the *documented* client options (their names,
    types and doc comments), because those exist only as comments and types.

Also here: the naming rule for environment variables and the bundle-size lookup.
"""
from __future__ import annotations

import gzip
import json
import os
import re
import shutil
import subprocess
import tempfile
from dataclasses import dataclass
from pathlib import Path

BUNDLE_BUDGET_BYTES = 15360  # Orchid's size budget for one gzipped, minified SDK
MAX_ENV_OPTIONS = 6  # most client options mapped to environment variables in the MCP examples
FACTS_BATCH = 800  # packages per Bun run (one run loads them all in one process)

# An option whose name looks like this holds a secret and gets a "paste your key" example value.
SECRET_RE = re.compile(r"(key|token|secret|password|passwd|credential|auth)", re.I)
_VERSION_TAIL = re.compile(r"-(?:openapi|swagger|v?\d+(?:\.\d+)*|\d{4}-\d{2}-\d{2})$", re.I)


@dataclass(frozen=True)
class Option:
    """One documented field of the SDK's constructor options."""

    name: str
    type: str
    optional: bool
    doc: str

    @property
    def is_text(self) -> bool:
        """True when the option holds plain text, so it can be filled from an environment variable."""
        t = self.type.replace(" ", "")
        return "string" in t and "=>" not in t and "Record<" not in t and "Headers" not in t and "[]" not in t

    @property
    def is_secret(self) -> bool:
        return self.is_text and bool(SECRET_RE.search(self.name))


# --------------------------------------------------------------------------
# Environment variable names
# --------------------------------------------------------------------------
def env_prefix(slug: str) -> str:
    """
    A short, readable prefix for a package's environment variables.
    'apisguru-apis-googleapis.com-androidpublisher-v2-openapi' -> 'GOOGLEAPIS_COM_ANDROIDPUBLISHER'
    """
    name = re.sub(r"^apisguru-apis-", "", slug.lower())
    while True:
        shorter = _VERSION_TAIL.sub("", name)
        if shorter == name or not shorter:
            break
        name = shorter
    prefix = re.sub(r"[^A-Z0-9]+", "_", name.upper()).strip("_") or "ORCHID"
    if prefix[0].isdigit():
        prefix = "API_" + prefix
    if len(prefix) > 40:  # cut at a word boundary so the name never ends mid-word
        prefix = prefix[:40].rsplit("_", 1)[0] if "_" in prefix[:40] else prefix[:40]
    return prefix.rstrip("_")


def env_name(prefix: str, option: str) -> str:
    """apiKey -> PREFIX_API_KEY"""
    snake = re.sub(r"(?<=[a-z0-9])(?=[A-Z])", "_", option).upper()
    return f"{prefix}_{snake}"


def env_options(options: list[Option]) -> list[Option]:
    """The text options worth exposing as environment variables: required and secret ones first."""
    text = [o for o in options if o.is_text]
    text.sort(key=lambda o: (o.optional and not o.is_secret, not o.is_secret, o.name))
    return text[:MAX_ENV_OPTIONS]


# --------------------------------------------------------------------------
# Reading the documented options from src/client.ts
# --------------------------------------------------------------------------
def _brace_body(text: str, open_at: int) -> str:
    depth = 0
    for i in range(open_at, len(text)):
        if text[i] == "{":
            depth += 1
        elif text[i] == "}":
            depth -= 1
            if depth == 0:
                return text[open_at + 1 : i]
    return text[open_at + 1 :]


def _options_type_name(source: str, class_name: str) -> str:
    """Name of the type the client constructor takes, defaulting to ClientOptions."""
    pattern = rf"class\s+{re.escape(class_name)}\b[^{{]*\{{" if class_name else r"class\s+\w+[^{]*\{"
    cls = re.search(pattern, source)
    if cls:
        ctor = re.search(r"constructor\s*\(\s*(?:(?:private|public|readonly)\s+)*\w+\s*\??\s*:\s*([A-Za-z0-9_]+)", source[cls.end() :])
        if ctor:
            return ctor.group(1)
    return "ClientOptions"


def parse_options(source: str, class_name: str) -> list[Option]:
    """Fields of the constructor options interface, with their doc comments."""
    type_name = _options_type_name(source, class_name)
    header = re.search(rf"(?:interface\s+{re.escape(type_name)}\b[^{{=]*|type\s+{re.escape(type_name)}\s*=\s*)\{{", source)
    if not header:
        return []
    body = _brace_body(source, header.end() - 1)
    options: list[Option] = []
    doc_lines: list[str] = []
    in_doc = False
    pending = ""  # a field can span several lines; collect it until its closing ; or ,
    depth = 0

    def finish_field() -> None:
        nonlocal pending, doc_lines, depth
        match = re.match(r"(?:readonly\s+)?([A-Za-z_$][\w$]*)(\?)?\s*:\s*(.+?)\s*[;,]?$", pending)
        if match:
            doc = re.sub(r"^/\*\*+|\*+/$", "", " ".join(doc_lines))
            doc = re.sub(r"\s*\*\s+", " ", doc).strip(" */")
            options.append(Option(match.group(1), match.group(3).strip(), bool(match.group(2)), doc))
        pending, doc_lines, depth = "", [], 0

    for raw in body.splitlines():
        line = raw.strip()
        if in_doc:
            doc_lines.append(line)
            in_doc = "*/" not in line
            continue
        if line.startswith("/**"):
            doc_lines = [line]
            in_doc = "*/" not in line
            continue
        if not line or line.startswith("//"):
            continue
        pending = f"{pending} {line}".strip()
        depth += sum(line.count(c) for c in "({[") - sum(line.count(c) for c in ")}]")
        if depth <= 0 and pending.endswith((";", ",")):
            finish_field()
    if pending:
        finish_field()
    return options


# --------------------------------------------------------------------------
# Bun facts
# --------------------------------------------------------------------------
def find_bun() -> str | None:
    home = Path.home()
    for candidate in (shutil.which("bun"), str(home / ".bun" / "bin" / "bun")):
        if candidate and Path(candidate).is_file():
            return candidate
    return None


def load_bun_facts(root: Path, slugs: list[str]) -> dict[str, dict]:
    """Ask Bun (via package_facts.ts) what each package exports. Raises if Bun is not installed."""
    bun = find_bun()
    if bun is None:
        raise RuntimeError("Bun is required to document packages (it loads each package to read its real exports) but was not found")
    script = Path(__file__).resolve().with_name("package_facts.ts")
    facts: dict[str, dict] = {}
    for start in range(0, len(slugs), FACTS_BATCH):
        batch = slugs[start : start + FACTS_BATCH]
        with tempfile.TemporaryDirectory(prefix="orchid-facts-") as tmp:
            slug_file, out_file = Path(tmp) / "slugs.txt", Path(tmp) / "facts.json"
            slug_file.write_text("\n".join(batch) + "\n", encoding="utf-8")
            res = subprocess.run(
                [bun, "run", str(script), "--root", str(root), "--pkgs-file", str(slug_file), "--out", str(out_file)],
                capture_output=True,
                text=True,
                cwd=str(root),
                timeout=900,
            )
            if res.returncode != 0 or not out_file.exists():
                raise RuntimeError(f"package_facts.ts failed: {(res.stderr or res.stdout).strip()[:400]}")
            facts.update(json.loads(out_file.read_text(encoding="utf-8")))
    return facts


# --------------------------------------------------------------------------
# Bundle size
# --------------------------------------------------------------------------
def bundle_cache_candidates(root: Path) -> list[Path]:
    """Where the factory keeps its size cache: in this checkout, or in the main repo of a worktree."""
    found = [root / ".atrui" / "bundle_cache.json"]
    if root.parent.name == "worktrees":
        found.append(root.parent.parent / "bundle_cache.json")
    override = os.environ.get("ORCHID_ATRUI_DIR")
    if override:
        found.append(Path(override) / "bundle_cache.json")
    return found


def load_bundle_cache(root: Path) -> dict:
    for path in bundle_cache_candidates(root):
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                return data
        except (OSError, ValueError):
            continue
    return {}


def _find_esbuild(root: Path) -> str | None:
    for base in [root, *root.parents]:
        candidate = base / "node_modules" / ".bin" / "esbuild"
        if candidate.is_file():
            return str(candidate)
    return shutil.which("esbuild")


def bundle_gzip_bytes(root: Path, slug: str, cache: dict) -> int | None:
    """gzip -9 size of the minified, bundled client (the number Orchid's 15 KB budget is checked against)."""
    cached = cache.get(slug)
    if isinstance(cached, dict) and int(cached.get("gzip_bytes") or 0) > 0:
        return int(cached["gzip_bytes"])
    client = root / "packages" / slug / "src" / "client.ts"
    esbuild = _find_esbuild(root)
    if esbuild and client.is_file():
        try:
            res = subprocess.run(
                [esbuild, str(client), "--bundle", "--minify", "--format=esm", "--platform=neutral", "--target=es2022"],
                capture_output=True,
                timeout=20,
                cwd=str(root),
            )
            if res.returncode == 0 and res.stdout:
                return len(gzip.compress(res.stdout, compresslevel=9))
        except (OSError, subprocess.SubprocessError):
            pass
    return None


def count_tests(root: Path, slug: str) -> int:
    total = 0
    test_dir = root / "packages" / slug / "test"
    if test_dir.is_dir():
        for path in sorted(test_dir.glob("*.test.ts")):
            try:
                total += len(re.findall(r"^\s*(?:test|it)(?:\.\w+)?\(", path.read_text(encoding="utf-8", errors="ignore"), re.M))
            except OSError:
                continue
    return total
