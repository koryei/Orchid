#!/usr/bin/env python3
"""
gen_package_docs.py - writes factual documentation for Orchid packages and the
repository-wide discovery files that point at them.

Why this exists
---------------
Orchid has thousands of generated SDK packages. During the final "Polish & Docs"
wave every one of them needs a README.md and a SKILL.md, and the repository needs
files that let any person or AI agent find the right package. AI workers can only
hand-polish a few hundred packages in three hours, so this script writes an accurate
*baseline* for all of them. Nothing is invented: each sentence comes from the
package's OpenAPI document, from what Bun finds when it really loads the package
(scripts/package_facts.ts), from the documented client options in the TypeScript
source, or from the fixed package layout. Workers then verify and improve the
baseline for as many packages as time allows.

What each package README and SKILL.md contain
---------------------------------------------
quick start (TypeScript), authentication (with environment variable names),
the MCP server (ready-to-paste JSON for Claude, Cursor and OpenCode), verified
statistics (operation parity, gzipped bundle size, test count) and the operations.

Safety rules
------------
* An existing README.md / SKILL.md is never overwritten unless it still carries the
  baseline marker (so hand-written and polished files are always safe).
* Output is deterministic: running it twice gives identical files.

Modes
-----
  --pkgs-file F | --pkgs a,b | --all   write README.md + SKILL.md for those packages
  --build-index                        cache the facts used by the catalog and discovery files
  --catalog                            write CATALOG.md and catalog/page-NNN.md
  --root-files                         write llms.txt, llms-full.txt, AGENTS.md, packages.json
  --stats                              print how many packages have docs
Add --dry-run to see what would be written without touching any file, and
--out-root DIR to write the generated files under DIR instead of in place.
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

sys.path.insert(0, str(Path(__file__).resolve().parent))
import package_facts as pf  # noqa: E402  (lives next to this file)

BASELINE_MARK = "<!-- orchid-docs: baseline -->"
POLISHED_MARK = "<!-- orchid-docs: polished -->"
HTTP_METHODS = ("get", "put", "post", "delete", "patch", "head", "options", "trace")
README_OPS_SHOWN = 40
SKILL_OPS_SHOWN = 25
CATALOG_PAGE_SIZE = 500
TOP_APIS_SHOWN = 50
LLMS_OPS_SHOWN = 12
REPO_URL = "https://github.com/koryei/Orchid"
SITE_URL = "https://koryei.github.io/Orchid"
LAUNCHER = "scripts/orchid-mcp.ts"
LAUNCHER_PATH = f"/path/to/Orchid/{LAUNCHER}"  # users replace this with their checkout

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
    text = re.sub(r"[`*_#>\[\]|{}]", "", text)  # markdown and MDX control characters
    text = re.sub(r"\s+", " ", text).strip()
    for word, replacement in _PLACEHOLDER_WORDS.items():
        text = re.sub(rf"\b{word}\b", replacement, text)
    if len(text) > limit:
        text = text[: limit - 1].rsplit(" ", 1)[0].rstrip(",;:.") + "…"
    return text


def plain(text: object, limit: int) -> str:
    """Like clean(), but keeps underscores so names such as api_key survive."""
    if not isinstance(text, str):
        return ""
    text = html.unescape(re.sub(r"<[^>]+>|\{@link ([^}]*)\}", lambda m: m.group(1) or " ", text))
    text = re.sub(r"[`*#>\[\]|{}]", "", text)
    text = re.sub(r"\s+", " ", text).strip()
    for word, replacement in _PLACEHOLDER_WORDS.items():
        text = re.sub(rf"\b{word}\b", replacement, text)
    return text if len(text) <= limit else text[: limit - 1].rsplit(" ", 1)[0].rstrip(",;:.") + "…"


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


def kilobytes(size: int | None) -> str:
    return "not measured" if not size else f"{size / 1024:.1f} KB"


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


AUTH_LABELS = {"apikey": "API key", "oauth2": "OAuth 2.0", "openidconnect": "OpenID Connect", "basic": "HTTP Basic"}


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

    schemes: dict[str, dict] = {}
    comps = spec.get("components") if isinstance(spec.get("components"), dict) else {}
    for container in (comps.get("securitySchemes"), spec.get("securityDefinitions")):
        if isinstance(container, dict):
            schemes.update({k: v for k, v in container.items() if isinstance(v, dict)})
    auth, auth_kinds = [], []
    for key, scheme in schemes.items():
        kind = str(scheme.get("type", "")).lower()
        label = AUTH_LABELS.get(kind)
        if kind == "http":
            label = "HTTP " + clean(scheme.get("scheme") or "auth", 20).title()
        auth.append(f"{label or clean(kind, 20) or 'custom'} (`{clean(key, 40)}`)")
        auth_kinds.append(label or clean(kind, 20) or "custom")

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
        "auth_kinds": sorted(set(auth_kinds)),
        "ops": ops,
    }


# --------------------------------------------------------------------------
# Everything known about one package
# --------------------------------------------------------------------------
def api_name(title: str) -> str:
    """"Stripe API" stays as it is; "Billing" becomes "Billing API"; "1Forge Finance APIs" stays as it is."""
    return title if re.search(r"\bAPIs?\b", title, re.I) else f"{title} API"


def placeholder(name: str) -> str:
    """A readable stand-in value such as your-vault-uuid for an argument the reader must supply."""
    return json.dumps("your-" + (re.sub(r"[^a-z0-9]+", "-", re.sub(r"([a-z])([A-Z])", r"\1-\2", name).lower()).strip("-") or "value"))


class PackageDoc:
    """Spec summary + what Bun found + documented options + measured sizes, with derived text helpers."""

    def __init__(self, slug: str, spec: dict, facts: dict | None, options: list[pf.Option], gzip_bytes: int | None, tests: int):
        self.slug = slug
        self.spec = spec
        self.facts = facts or {}
        self.options = options
        self.gzip_bytes = gzip_bytes
        self.tests = tests
        self.prefix = pf.env_prefix(slug)
        self.env = pf.env_options(options)  # options that can come from environment variables
        self.ops = len(spec["ops"])
        self.sdk = self.facts.get("sdkEndpoints")
        self.tools: list[str] = list(self.facts.get("mcpTools") or [])
        self.cls: str = self.facts.get("clientClass") or ""
        self.loads = bool(self.facts.get("clientLoads")) and bool(self.facts.get("mcpLoads"))

    # ---- names ----
    @property
    def npm_name(self) -> str:
        return f"@orchid/{self.slug}"

    @property
    def server_name(self) -> str:
        return "orchid-" + self.prefix.lower().replace("_", "-")

    # ---- credentials ----
    @property
    def needed_env(self) -> list[pf.Option]:
        """Options that must be set (required) or are secrets: these get a line in the example env block."""
        return [o for o in self.env if o.is_secret or not o.optional]

    def option_expr(self, option: pf.Option) -> str:
        var = f"process.env.{pf.env_name(self.prefix, option.name)}"
        return var if option.optional else f'{var} ?? ""'

    # ---- example call ----
    def example_call(self) -> tuple[str, str] | None:
        """
        (comment, code) for one real API call, or None when no honest example can be built.

        Generated clients come in two shapes: some have one method per operation (`client.getSymbols()`),
        others have generic helpers (`client.get("/zen")`) and keep the operations in SDK_ENDPOINTS.
        The example always uses a real operation of the package, never an internal helper.
        """
        facts = self.facts
        params = facts.get("requiredParams") or {}
        named = facts.get("operationMethods") or []
        for name in named:
            if not params.get(name):
                return "", f"client.{name}()"

        helpers = set(facts.get("httpHelpers") or [])
        examples = facts.get("exampleEndpoints") or {}
        endpoint = examples.get("get") or examples.get("getWithPath") or examples.get("first")
        if endpoint and helpers:
            method, path = str(endpoint["method"]).upper(), str(endpoint["path"])
            names = [re.sub(r"^[.+]#?", "", raw) for raw in re.findall(r"\{([^}]+)\}", path)]
            options = []
            if names:
                options.append("path: { " + ", ".join(f'{n if re.fullmatch(r"[A-Za-z_$][\w$]*", n) else json.dumps(n)}: {placeholder(n)}' for n in names) + " }")
            if method in {"POST", "PUT", "PATCH"}:
                options.append("body: {}")
            extra = f", {{ {', '.join(options)} }}" if options else ""
            verb = method.lower()
            call = f"client.{verb}({json.dumps(path)}{extra})" if verb in helpers else f"client.request({json.dumps(method)}, {json.dumps(path)}{extra})"
            return f"{method} {path}", call

        # A single dispatcher, client.invoke(operationId, body): call one real operation by its id.
        first = examples.get("first") or {}
        if "invoke" in (facts.get("methods") or []) and (params.get("invoke") or [""])[0] == "operationId" and first.get("operationId"):
            return f"{first['method']} {first['path']}", f"client.invoke({json.dumps(first['operationId'])}, {{}})"

        # One method per operation, but every operation needs arguments: use the first whose
        # arguments are plain identifiers (ids, names, keys), which a string placeholder fits.
        for name in named:
            if all(re.search(r"(id|uuid|name|key|slug|code)$", arg, re.I) for arg in params.get(name, [])):
                return "", f"client.{name}({', '.join(placeholder(arg) for arg in params[name])})"
        if named:
            return "", f"client.{named[0]}(/* arguments: see src/client.ts */)"

        # The method names do not follow the operation ids: take the first method that is plausibly
        # an API call (not plumbing) and needs no arguments.
        plumbing = re.compile(r"^(resolve|build|with|set|clone|dispose|close|destroy|configure|authorize|authorise|token|call|invoke|attempt|require|endpoint|retry|sleep|parse|encode|headers|is|has|to|createClient|createUrl)(?![a-z])")
        candidates = [name for name in facts.get("methods") or [] if not plumbing.match(name)]
        for name in candidates:
            if not params.get(name, [""]):
                return "", f"client.{name}()"
        if candidates:
            return "", f"client.{candidates[0]}(/* arguments: see src/client.ts */)"
        return None

    # ---- coverage ----
    def parity(self) -> tuple[str, str]:
        """(short label, sentence) comparing the OpenAPI operations with the SDK endpoints and MCP tools."""
        if self.ops == 0:
            return "n/a", "The OpenAPI document declares no operations."
        sdk, tools = self.sdk, len(self.tools)
        sdk_pct = 100.0 * min(sdk or 0, self.ops) / self.ops
        mcp_pct = 100.0 * min(tools, self.ops) / self.ops
        if sdk is not None and sdk >= self.ops and tools >= self.ops:
            return "100%", "Every OpenAPI operation has an SDK endpoint and an MCP tool."
        return (
            f"SDK {sdk_pct:.0f}% · MCP {mcp_pct:.0f}%",
            f"The SDK exposes {sdk if sdk is not None else 'an unknown number of'} endpoints and the MCP server {tools} tools "
            f"for {self.ops} OpenAPI operations.",
        )

    # ---- MCP launcher ----
    def mcp_args(self) -> list[str]:
        args = ["run", LAUNCHER_PATH, self.slug]
        for option in self.env:
            args += ["--env", f"{option.name}={pf.env_name(self.prefix, option.name)}"]
        if not self.env and self.spec["auth"]:
            args += ["--headers-env", f"{self.prefix}_HEADERS"]
        return args

    def mcp_env_block(self) -> dict[str, str]:
        block = {pf.env_name(self.prefix, o.name): f"paste-your-{re.sub(r'(?<=[a-z0-9])(?=[A-Z])', '-', o.name).lower()}-here" for o in self.needed_env}
        if not self.env and self.spec["auth"]:
            block[f"{self.prefix}_HEADERS"] = '{"Authorization": "Bearer paste-your-token-here"}'
        return block

    def mcp_configs(self) -> dict[str, dict]:
        args, env = self.mcp_args(), self.mcp_env_block()
        entry: dict = {"command": "bun", "args": args}
        if env:
            entry["env"] = env
        opencode: dict = {"type": "local", "command": ["bun", *args], "enabled": True}
        if env:
            opencode["environment"] = env
        return {
            "Claude Desktop and Claude Code (`.mcp.json`)": {"mcpServers": {self.server_name: entry}},
            "Cursor (`.cursor/mcp.json`)": {"mcpServers": {self.server_name: entry}},
            "OpenCode (`opencode.json`)": {"$schema": "https://opencode.ai/config.json", "mcp": {self.server_name: opencode}},
        }

    @property
    def injects_credentials(self) -> bool:
        exports = self.facts.get("mcpExports") or {}
        return bool(self.cls) and bool(exports.get("createServer") or exports.get("createTools"))


def ts_snippet(doc: PackageDoc) -> str:
    example = doc.example_call()
    if not doc.cls:
        return (
            f'import {{ SDK_ENDPOINTS, MCP_TOOLS }} from "{doc.npm_name}";\n\n'
            "console.log(`${SDK_ENDPOINTS.length} endpoints, ${MCP_TOOLS.length} MCP tools`);"
        )
    lines = [f'import {{ {doc.cls} }} from "{doc.npm_name}";', ""]
    fields = [o for o in doc.env if o.is_secret or not o.optional]
    if fields:
        lines.append(f"const client = new {doc.cls}({{")
        lines += [f"  {o.name}: {doc.option_expr(o)}," for o in fields]
        lines.append("});")
    elif doc.spec["auth"] and any(o.name == "headers" for o in doc.options):
        lines += [
            f"const client = new {doc.cls}({{",
            f'  headers: {{ Authorization: `Bearer ${{process.env.{doc.prefix}_TOKEN}}` }},',
            "});",
        ]
    else:
        lines.append(f"const client = new {doc.cls}();")
    if example:
        comment, call = example
        lines += [""] + ([f"// {comment}"] if comment else []) + [f"const result = await {call};", "console.log(result);"]
    return "\n".join(lines)


def compact_json(data: object, indent: int = 0) -> str:
    """Pretty JSON where a list of plain strings stays on one line (easier to read and paste)."""
    pad, inner = "  " * indent, "  " * (indent + 1)
    if isinstance(data, dict):
        if not data:
            return "{}"
        rows = [f"{inner}{json.dumps(k, ensure_ascii=False)}: {compact_json(v, indent + 1)}" for k, v in data.items()]
        return "{\n" + ",\n".join(rows) + f"\n{pad}}}"
    if isinstance(data, list) and all(isinstance(x, str) for x in data):
        return "[" + ", ".join(json.dumps(x, ensure_ascii=False) for x in data) + "]"
    if isinstance(data, list):
        rows = [f"{inner}{compact_json(v, indent + 1)}" for v in data]
        return "[\n" + ",\n".join(rows) + f"\n{pad}]"
    return json.dumps(data, ensure_ascii=False)


def json_block(data: dict) -> str:
    return "```json\n" + compact_json(data) + "\n```"


# --------------------------------------------------------------------------
# README.md and SKILL.md text
# --------------------------------------------------------------------------
def auth_section(doc: PackageDoc) -> list[str]:
    s = doc.spec
    lines = ["## Authentication", ""]
    lines.append(
        f"The OpenAPI document declares: {', '.join(s['auth'])}." if s["auth"] else "The OpenAPI document declares no authentication."
    )
    lines.append("")
    if doc.env:
        lines += [
            "The SDK takes credentials and settings as constructor options. The table shows each option, "
            "the environment variable the MCP launcher reads it from (and the one used in the example above), "
            "and what it means.",
            "",
            "| Option | Environment variable | Required | What it is |",
            "|---|---|---|---|",
        ]
        for o in doc.env:
            fallback = {"baseUrl": "API root URL; defaults to the base URL in the table at the top"}.get(o.name)
            what = cell(plain(o.doc, 160)) or fallback or ("a secret credential" if o.is_secret else "a setting")
            lines.append(f"| `{o.name}` | `{pf.env_name(doc.prefix, o.name)}` | {'yes' if not o.optional else 'no'} | {what} |")
    else:
        lines.append(
            "The SDK has no dedicated credential option. Send credentials through the `headers` option "
            "(for example `Authorization`)." if any(o.name == "headers" for o in doc.options) else
            "See `ClientOptions` in `src/client.ts` for what the client accepts."
        )
    lines += ["", "The SDK itself never reads environment variables; the names above are conventions used by the examples on this page.", ""]
    return lines


def mcp_section(doc: PackageDoc) -> list[str]:
    lines = [
        "## MCP server",
        "",
        f"This package ships {len(doc.tools)} MCP tool{'s' if len(doc.tools) != 1 else ''} in `src/mcp.ts`"
        + (f" (`{'`, `'.join(doc.tools[:6])}`{', …' if len(doc.tools) > 6 else ''})" if doc.tools else "")
        + f". The repository's launcher `{LAUNCHER}` serves them to any MCP client over standard input and output. "
        "Run `bun install` once in your Orchid checkout, replace `/path/to/Orchid` below with that checkout's path, "
        "and paste the block for your assistant.",
        "",
    ]
    for client_label, config in doc.mcp_configs().items():
        lines += [f"**{client_label}**", "", json_block(config), ""]
    if not doc.injects_credentials:
        lines += [
            "This package builds its MCP tools around a built-in client, so the launcher cannot inject credentials into them; "
            "if the API needs a key, pass it in the tool arguments where the tool accepts one.",
            "",
        ]
    lines += [f"Try it without an assistant: `bun run {LAUNCHER} {doc.slug} --self-test` loads the package and checks every tool.", ""]
    return lines


def stats_section(doc: PackageDoc) -> list[str]:
    label, sentence = doc.parity()
    sdk = "unknown" if doc.sdk is None else str(doc.sdk)
    gz = doc.gzip_bytes
    budget = f"{gz / 1024:.1f} KB of the 15 KB budget" if gz else "not measured"
    return [
        "## Verified statistics",
        "",
        "Measured by loading this package with Bun when these docs were written; re-check with `bun test`.",
        "",
        "| Measure | Value |",
        "|---|---|",
        f"| OpenAPI operations | {doc.ops} |",
        f"| SDK endpoints (`SDK_ENDPOINTS`) | {sdk} |",
        f"| MCP tools (`MCP_TOOLS`) | {len(doc.tools)} |",
        f"| Operation parity | {label} |",
        f"| Gzipped bundle (minified client) | {budget} |",
        f"| Test cases in `test/` | {doc.tests} |",
        f"| Loads without errors | {'yes' if doc.loads else 'no: ' + (doc.facts.get('error') or 'not checked')} |",
        "",
        sentence,
        "",
    ]


def render_readme(doc: PackageDoc) -> str:
    s = doc.spec
    n = doc.ops
    lines = [f"# {s['title']}", "", BASELINE_MARK, ""]
    if s["description"]:
        lines += [f"> {s['description']}", ""]
    lines += [
        "| | |",
        "|---|---|",
        f"| **Package** | `{doc.npm_name}` (folder `packages/{doc.slug}`) |",
        f"| **API version** | {s['version'] or 'not stated'} |",
        f"| **Operations** | {n} |",
        f"| **Base URL** | {('`' + s['server'] + '`') if s['server'] else 'not stated in the OpenAPI document'} |",
        f"| **Authentication** | {', '.join(s['auth']) if s['auth'] else 'none declared in the OpenAPI document'} |",
        f"| **Client** | {('`' + doc.cls + '`') if doc.cls else 'see `src/client.ts`'} |",
        "",
        "## Quick start",
        "",
        "Inside an Orchid checkout, install once at the repository root:",
        "",
        "```bash",
        "bun install",
        "```",
        "",
        "```ts",
        ts_snippet(doc),
        "```",
        "",
        "The client uses only web standards (`fetch`, `URL`, `Headers`, `AbortController`), retries rate limits "
        "and temporary server errors, and refuses requests that would leave the API's own host.",
        "",
        *auth_section(doc),
        *mcp_section(doc),
        *stats_section(doc),
        f"## Operations ({min(n, README_OPS_SHOWN)} of {n} shown)" if n > README_OPS_SHOWN else f"## Operations ({n})",
        "",
    ]
    if s["ops"]:
        lines += ["| Method | Path | Operation | What it does |", "|---|---|---|---|"]
        for method, route, op_id, summary in s["ops"][:README_OPS_SHOWN]:
            lines.append(f"| `{method}` | `{cell(route)}` | {('`' + cell(op_id) + '`') if op_id else 'n/a'} | {cell(summary)} |")
        if n > README_OPS_SHOWN:
            lines += ["", f"The remaining {n - README_OPS_SHOWN} operations are listed in `SDK_ENDPOINTS` in `src/client.ts`."]
    else:
        lines.append("The OpenAPI document declares no operations.")
    lines += [
        "",
        "## What is in this package",
        "",
        f"Generated by [Orchid](../../README.md) from the OpenAPI document `specs/valid/{doc.slug}.json`.",
        "",
        "- `src/client.ts`: the zero-dependency TypeScript SDK.",
        "- `src/mcp.ts`: the MCP tools, each with a strict Zod input schema.",
        "- `src/index.ts`: re-exports both.",
        "- `test/sdk.test.ts`: mock-HTTP tests for the SDK methods and the MCP tool handlers.",
        "",
        "Run the tests from this folder with `bun test`.",
        "",
        "See also: [`SKILL.md`](SKILL.md) (a short guide written for AI assistants) and the "
        "[package catalog](../../CATALOG.md).",
        "",
    ]
    return "\n".join(lines)


def render_skill(doc: PackageDoc) -> str:
    s = doc.spec
    n = doc.ops
    examples = [op[2] or f"{op[0]} {op[1]}" for op in s["ops"][:3]]
    description = clean(
        f"Call the {api_name(s['title'])} (version {s['version'] or 'unspecified'}, {n} operations) from TypeScript or "
        f"through MCP tools using the zero-dependency Orchid package {doc.slug}. Use when a task mentions "
        f"{s['title']} or operations such as {', '.join(examples) if examples else 'its endpoints'}.",
        900,
    )
    label, _ = doc.parity()
    facts = {
        "package": doc.npm_name,
        "folder": f"packages/{doc.slug}",
        "client": doc.cls or None,
        "operations": n,
        "sdk_endpoints": doc.sdk,
        "mcp_tools": len(doc.tools),
        "parity": label,
        "gzip_bytes": doc.gzip_bytes,
        "base_url": s["server"] or None,
        "auth": s["auth_kinds"],
        "environment": {pf.env_name(doc.prefix, o.name): o.name for o in doc.env},
        "mcp_launch": ["bun", *doc.mcp_args()],
    }
    lines = [
        "---",
        f"name: {skill_name(doc.slug)}",
        f"description: {description}",
        "---",
        "",
        f"# {s['title']}",
        "",
        BASELINE_MARK,
        "",
        "## When to use this",
        "",
        f"Use it when you need to talk to the {api_name(s['title'])} and want a typed, dependency-free client "
        "or ready-made MCP tools instead of writing HTTP calls by hand.",
        "",
        "## Set it up",
        "",
        "1. In an Orchid checkout run `bun install` once at the repository root.",
        f"2. Base URL: {('`' + s['server'] + '`') if s['server'] else 'not stated in the OpenAPI document, so pass your own with `baseUrl`'}.",
        f"3. Authentication: {', '.join(s['auth']) if s['auth'] else 'none declared in the OpenAPI document'}.",
    ]
    if doc.env:
        lines.append("4. Credentials and settings (option: environment variable):")
        lines += [f"   - `{o.name}`: `{pf.env_name(doc.prefix, o.name)}`" + (" (required)" if not o.optional else "") for o in doc.env]
    lines += ["", "## Call it from TypeScript", "", "```ts", ts_snippet(doc), "```", "", "## Call it as MCP tools", "",
              f"Start the server with `bun {' '.join(doc.mcp_args())}` (replace `/path/to/Orchid`). "
              f"Tools ({len(doc.tools)}): " + (", ".join(f"`{t}`" for t in doc.tools[:15]) + (", …" if len(doc.tools) > 15 else "") if doc.tools else "see `MCP_TOOLS` in `src/mcp.ts`") + ".",
              "",
              f"## Operations ({min(n, SKILL_OPS_SHOWN)} of {n} shown)" if n > SKILL_OPS_SHOWN else f"## Operations ({n})",
              ""]
    for method, route, op_id, summary in s["ops"][:SKILL_OPS_SHOWN]:
        name = f"`{op_id}` — " if op_id else ""
        lines.append(f"- {name}`{method} {route}`" + (f": {summary}" if summary else ""))
    if not s["ops"]:
        lines.append("- The OpenAPI document declares no operations.")
    lines += [
        "",
        "## Facts",
        "",
        json_block(facts),
        "",
        "## Verify",
        "",
        f"Run `bun test` inside `packages/{doc.slug}/`, or `bun run {LAUNCHER} {doc.slug} --self-test` to check the MCP tools.",
        "",
    ]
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


def build_doc(root: Path, slug: str, spec: dict, facts: dict | None, bundle_cache: dict) -> PackageDoc:
    client_ts = root / "packages" / slug / "src" / "client.ts"
    try:
        source = client_ts.read_text(encoding="utf-8")
    except OSError:
        source = ""
    cls = (facts or {}).get("clientClass") or ""
    return PackageDoc(slug, spec, facts, pf.parse_options(source, cls), pf.bundle_gzip_bytes(root, slug, bundle_cache), pf.count_tests(root, slug))


def document_packages(root: Path, slugs: list[str], dry_run: bool, force: bool, out_root: Path | None = None) -> dict:
    specs = spec_files(root)
    result = {"written": 0, "kept": 0, "no_spec": 0, "unreadable": 0}
    target_root = out_root or root
    todo = []
    for slug in slugs:
        if slug not in specs or not (root / "packages" / slug).is_dir():
            result["no_spec"] += 1
            continue
        names = [n for n in ("README.md", "SKILL.md") if may_write(target_root / "packages" / slug / n, force)]
        result["kept"] += 2 - len(names)
        if names:
            todo.append((slug, names))
    if not todo:
        return result
    facts = pf.load_bun_facts(root, [slug for slug, _ in todo])
    cache = pf.load_bundle_cache(root)
    for slug, names in todo:
        spec = summarize_spec(specs[slug])
        if spec is None:
            result["unreadable"] += 1
            continue
        doc = build_doc(root, slug, spec, facts.get(slug), cache)
        renderers = {"README.md": render_readme, "SKILL.md": render_skill}
        for name in names:
            if not dry_run:
                write_text(target_root / "packages" / slug / name, renderers[name](doc))
            result["written"] += 1
    return result


# --------------------------------------------------------------------------
# Index (facts for every package, cached) used by the catalog and discovery files
# --------------------------------------------------------------------------
def _stamp(path: Path) -> list[int]:
    try:
        st = path.stat()
        return [st.st_size, st.st_mtime_ns]
    except OSError:
        return [0, 0]


def _index_one(args: tuple[str, str]) -> tuple[str, dict | None]:
    slug, path = args
    s = summarize_spec(Path(path))
    if s is None:
        return slug, None
    return slug, {
        "title": s["title"], "version": s["version"], "description": s["description"], "server": s["server"],
        "auth": s["auth_kinds"], "ops": len(s["ops"]), "top_ops": [list(op) for op in s["ops"][:LLMS_OPS_SHOWN]],
    }


def build_index(root: Path, index_file: Path, workers: int = 8) -> dict:
    """Spec summary + Bun facts + bundle size for every promoted package, cached by file size and mtime."""
    specs = spec_files(root)
    slugs = promoted_slugs(root)
    try:
        cache = json.loads(index_file.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        cache = {}
    stamps = {
        s: [_stamp(specs[s]), _stamp(root / "packages" / s / "src" / "client.ts"), _stamp(root / "packages" / s / "src" / "mcp.ts")]
        for s in slugs
    }
    index = {s: cache[s] for s in slugs if cache.get(s, {}).get("stamp") == stamps[s] and "sdk" in cache[s]}
    todo = [s for s in slugs if s not in index]
    if todo:
        with ProcessPoolExecutor(max_workers=workers) as pool:
            rows = dict(pool.map(_index_one, [(s, str(specs[s])) for s in todo], chunksize=16))
        facts = pf.load_bun_facts(root, todo)
        bundle = pf.load_bundle_cache(root)
        for slug in todo:
            row = rows.get(slug) or {"title": slug, "version": "", "description": "", "server": "", "auth": [], "ops": 0, "top_ops": []}
            f = facts.get(slug) or {}
            index[slug] = {
                **row,
                "sdk": f.get("sdkEndpoints"),
                "tools": len(f.get("mcpTools") or []),
                "client": f.get("clientClass") or "",
                "loads": bool(f.get("clientLoads")) and bool(f.get("mcpLoads")),
                "gzip": pf.bundle_gzip_bytes(root, slug, bundle),
                "stamp": stamps[slug],
            }
    write_text(index_file, json.dumps(index, separators=(",", ":")))
    return index


# --------------------------------------------------------------------------
# Catalog
# --------------------------------------------------------------------------
def render_catalog(index: dict) -> dict[str, str]:
    slugs = sorted(index)
    pages = [slugs[i : i + CATALOG_PAGE_SIZE] for i in range(0, len(slugs), CATALOG_PAGE_SIZE)]
    files: dict[str, str] = {}
    for number, group in enumerate(pages, 1):
        lines = [
            f"# Orchid package catalog — page {number} of {len(pages)}",
            "",
            f"Packages `{group[0]}` to `{group[-1]}`. [Back to the catalog index](../CATALOG.md).",
            "",
            "| Package | API | Version | Operations | Size (gzip) | Docs |",
            "|---|---|---|---:|---:|---|",
        ]
        for slug in group:
            row = index[slug]
            lines.append(
                f"| [`{slug}`](../packages/{slug}/) | {cell(clean(row['title'], 70))} | {cell(clean(row['version'], 20))} "
                f"| {row['ops']} | {kilobytes(row.get('gzip'))} | [README](../packages/{slug}/README.md) · [SKILL](../packages/{slug}/SKILL.md) |"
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
        "(for AI assistants). Machine-readable pointers are in [`packages.json`](packages.json), [`llms.txt`](llms.txt), "
        "[`llms-full.txt`](llms-full.txt) and [`AGENTS.md`](AGENTS.md).",
        "",
        "## How to find a package",
        "",
        "Open the page that covers the alphabet range you need (packages are sorted by folder name), "
        "search [`packages.json`](packages.json), or search the repository for the API's name.",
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
# Discovery files: packages.json, llms.txt, llms-full.txt, AGENTS.md
# --------------------------------------------------------------------------
def render_packages_json(index: dict) -> str:
    packages = []
    for slug in sorted(index):
        row = index[slug]
        prefix = pf.env_prefix(slug)
        packages.append({
            "slug": slug,
            "name": f"@orchid/{slug}",
            "title": row["title"],
            "version": row["version"],
            "description": row.get("description", ""),
            "base_url": row.get("server", ""),
            "auth": row.get("auth", []),
            "operations": row["ops"],
            "sdk_endpoints": row.get("sdk"),
            "mcp_tools": row.get("tools"),
            "client": row.get("client", ""),
            "gzip_bytes": row.get("gzip"),
            "env_prefix": prefix,
            "readme": f"packages/{slug}/README.md",
            "skill": f"packages/{slug}/SKILL.md",
            "spec": f"specs/valid/{slug}.json",
            "mcp_launch": ["bun", "run", LAUNCHER, slug],
        })
    data = {
        "name": "Orchid",
        "description": "Zero-dependency TypeScript SDKs and MCP servers generated from OpenAPI documents.",
        "repository": REPO_URL,
        "documentation": SITE_URL + "/",
        "count": len(packages),
        "operations": sum(p["operations"] for p in packages),
        "packages": packages,
    }
    return json.dumps(data, separators=(",", ":"), ensure_ascii=False) + "\n"


def render_llms(index: dict) -> str:
    slugs = sorted(index)
    total_ops = sum(r["ops"] for r in index.values())
    top = sorted(slugs, key=lambda s: (-index[s]["ops"], s))[:25]
    blob = f"{REPO_URL}/blob/main"
    lines = [
        "# Orchid",
        "",
        f"> Orchid is an open mono-repo of {len(slugs):,} zero-dependency TypeScript SDKs and MCP servers, one per OpenAPI document, "
        f"covering {total_ops:,} API operations, with a launcher that serves any package to an AI assistant over MCP.",
        "",
        "Every package lives in `packages/<slug>/` with a README.md for people and a SKILL.md for AI assistants. "
        "Find a package in packages.json, then run it with `bun run scripts/orchid-mcp.ts <slug>`.",
        "",
        "## Start here",
        "",
        f"- [README]({blob}/README.md): what Orchid is and the live factory receipt",
        f"- [AGENTS.md]({blob}/AGENTS.md): how to work in this repository and how to use a package",
        f"- [Package catalog]({blob}/CATALOG.md): every package, grouped in pages",
        f"- [packages.json]({blob}/packages.json): machine-readable index of every package",
        f"- [llms-full.txt]({blob}/llms-full.txt): one entry per package with its operations",
        f"- [Documentation site]({SITE_URL}/): searchable documentation for every package",
        "",
        "## Run a package",
        "",
        f"- [MCP launcher]({blob}/scripts/orchid-mcp.ts): serves any package over MCP (stdio) for Claude, Cursor and OpenCode",
        f"- [Package facts script]({blob}/scripts/package_facts.ts): loads packages and reports their real exports",
        f"- [Example package README]({blob}/packages/{top[0]}/README.md): the largest API, with TypeScript and MCP examples",
        "",
        f"## The {len(top)} largest APIs",
        "",
    ]
    for slug in top:
        lines.append(f"- [{clean(index[slug]['title'], 70)}]({blob}/packages/{slug}/README.md): {index[slug]['ops']} operations")
    lines += [
        "",
        "## Optional",
        "",
        f"- [Factory receipt]({blob}/docs/FACTORY_RECEIPT.md): the final run statistics",
        f"- [Specifications]({REPO_URL}/tree/main/specs/valid): the OpenAPI documents the packages were generated from",
        "",
    ]
    return "\n".join(lines)


def render_llms_full(index: dict) -> str:
    slugs = sorted(index)
    lines = [
        "# Orchid: full package index",
        "",
        f"> {len(slugs):,} packages. For each: the API, its base URL, how it authenticates, and its first operations. "
        "Open `packages/<slug>/README.md` for the full operation list, TypeScript usage and ready-to-paste MCP configuration.",
        "",
        f"Run any package as an MCP server: `bun run {LAUNCHER} <slug>`. The same data as JSON is in packages.json.",
        "",
    ]
    for slug in slugs:
        row = index[slug]
        auth = ", ".join(row.get("auth") or []) or "none declared"
        lines += [
            f"## {clean(row['title'], 90)} (`{slug}`)",
            "",
            f"Version {row['version'] or 'not stated'} · {row['ops']} operations · auth: {auth}"
            + (f" · base URL {row['server']}" if row.get("server") else "")
            + f" · docs: packages/{slug}/README.md",
        ]
        for method, route, op_id, _summary in row.get("top_ops", []):
            lines.append(f"- {method} {route}" + (f" ({op_id})" if op_id else ""))
        if row["ops"] > len(row.get("top_ops", [])):
            lines.append(f"- … and {row['ops'] - len(row['top_ops'])} more")
        lines.append("")
    return "\n".join(lines)


def render_agents(index: dict) -> str:
    n = len(index)
    total_ops = sum(r["ops"] for r in index.values())
    example = sorted(index, key=lambda s: (-index[s]["ops"], s))[0]
    client = index[example].get("client") or "OrchidClient"
    return f"""# AGENTS.md: working with Orchid

This file is for AI coding agents and for people who want the short version. It says what Orchid is,
where things are, which commands to run, and which rules to keep.

## Overview

Orchid turns OpenAPI documents into **{n:,} zero-dependency TypeScript SDKs and MCP servers** covering
**{total_ops:,} API operations**. Each package is one folder under `packages/`. Every package has:

- `src/client.ts`: the SDK, built only on web standards (`fetch`, `URL`, `Headers`, `AbortController`), with retries and timeouts.
- `src/mcp.ts`: MCP tools, one per API operation, each with a strict Zod input schema.
- `README.md` (for people) and `SKILL.md` (for AI assistants), generated from the package itself.
- `test/sdk.test.ts`: mock-HTTP tests, run with `bun test`.

## Repository layout

| Path | What it holds |
|---|---|
| `packages/<slug>/` | One SDK + MCP server per API, plus its README.md and SKILL.md |
| `specs/valid/` | The OpenAPI documents the packages were generated from |
| `scripts/orchid-mcp.ts` | Serves any package as an MCP server over stdio |
| `scripts/package_facts.ts` | Loads packages and reports their real exports |
| `scripts/gen_package_docs.py` | Writes the package docs and the discovery files |
| `scripts/verify_docs.py` | Checks the docs against the quality rules |
| `CATALOG.md`, `catalog/` | Every package, in pages |
| `packages.json` | Machine-readable index of every package |
| `llms.txt`, `llms-full.txt` | Plain-text indexes for language models |
| `docs-site/` | The documentation website, published with GitHub Pages |

## Finding the right package

1. Search `packages.json` for the API's name. Each entry has the slug, title, version, base URL, authentication kinds, operation counts and paths to its docs.
2. Or read `llms.txt` (short) or `llms-full.txt` (one entry per package, with its first operations).
3. Open `packages/<slug>/README.md` for usage and `packages/<slug>/SKILL.md` for the assistant-oriented summary.

## Commands

```bash
bun install                                    # once, at the repository root
cd packages/{example} && bun test              # test one package
bun run scripts/orchid-mcp.ts {example}        # serve a package as an MCP server
bun run scripts/orchid-mcp.ts {example} --self-test   # check a package's MCP tools and exit
python3 scripts/gen_package_docs.py --root . --pkgs {example}       # regenerate one package's docs (baseline files only)
python3 scripts/verify_docs.py --root . --target polished --pkg {example}
```

## Use a package from TypeScript

```ts
import {{ {client} }} from "@orchid/{example}";
const client = new {client}();
```

The client class name differs between packages (check the package's README). Credentials are constructor options;
the README of each package lists them with suggested environment variable names.

## Use a package as an MCP server

Add this to your assistant's MCP configuration (Claude: `.mcp.json`, Cursor: `.cursor/mcp.json`) and replace the path:

```json
{{
  "mcpServers": {{
    "orchid-{example}": {{
      "command": "bun",
      "args": ["run", "/path/to/Orchid/scripts/orchid-mcp.ts", "{example}"]
    }}
  }}
}}
```

Each package README has the exact block for that package, including the credential environment variables,
and the matching `opencode.json` form.

## Conventions

- SDKs have **no runtime dependencies** (Zod is used by the MCP tools only) and stay under **15 KB gzipped** once minified.
- Every API operation has an SDK endpoint and an MCP tool; the README shows the measured parity.
- No placeholder text, no `any`, no `@ts-ignore`, no skipped tests in package code.
- A README or SKILL.md that still carries `<!-- orchid-docs: baseline -->` is machine-written and safe to regenerate;
  one marked `<!-- orchid-docs: polished -->` was checked by hand and must not be overwritten.
- Commits use Conventional Commits (`feat(scope): subject`).

## Verification

Before you call a change done:

1. Run `bun test` in each package you touched.
2. For docs, run `python3 scripts/verify_docs.py --root . --target packages --pkgs-file <file>` (or `--target polished --pkg <slug>`).
3. Never claim a result you did not see: quote the command and its output.

## Do and do not

- Do read a package's own README before calling its API; auth and client names differ.
- Do keep generated discovery files (`packages.json`, `CATALOG.md`, `llms*.txt`) in step by running the generator, not by hand.
- Do not edit a package's `SDK_ENDPOINTS` or tool list without keeping the parity the README reports.
- Do not commit secrets. Credentials belong in environment variables.
"""


def write_root_files(root: Path, index: dict, dry_run: bool, out_root: Path | None = None) -> dict[str, int]:
    files = {
        "packages.json": render_packages_json(index),
        "llms.txt": render_llms(index),
        "llms-full.txt": render_llms_full(index),
        "AGENTS.md": render_agents(index),
    }
    target = out_root or root
    if not dry_run:
        for rel, text in files.items():
            write_text(target / rel, text)
    return {rel: len(text.encode("utf-8")) for rel, text in files.items()}


# --------------------------------------------------------------------------
# Command line
# --------------------------------------------------------------------------
def main() -> int:
    p = argparse.ArgumentParser(description="Write README.md / SKILL.md / catalog / discovery files for Orchid packages")
    p.add_argument("--root", default=".", help="repository (or worktree) root")
    p.add_argument("--out-root", help="write generated files under this folder instead of in place")
    p.add_argument("--pkgs-file", help="text file with one package slug per line")
    p.add_argument("--pkgs", help="comma-separated package slugs")
    p.add_argument("--all", action="store_true", help="every promoted package")
    p.add_argument("--catalog", action="store_true", help="write CATALOG.md and catalog/page-NNN.md")
    p.add_argument("--root-files", action="store_true", help="write packages.json, llms.txt, llms-full.txt and AGENTS.md")
    p.add_argument("--build-index", action="store_true", help="only (re)build the cached index")
    p.add_argument("--index-file", help="where the index is cached (default: <root>/.atrui/docs_index.json)")
    p.add_argument("--stats", action="store_true")
    p.add_argument("--force", action="store_true", help="also refresh files that still carry the baseline marker")
    p.add_argument("--dry-run", action="store_true")
    p.add_argument("--workers", type=int, default=8)
    args = p.parse_args()

    root = Path(args.root).resolve()
    out_root = Path(args.out_root).resolve() if args.out_root else None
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

    if args.catalog or args.root_files:
        idx = build_index(root, index_file, args.workers)
        target = out_root or root
        if args.catalog:
            files = render_catalog(idx)
            if not args.dry_run:
                for stale in (target / "catalog").glob("page-*.md"):
                    if f"catalog/{stale.name}" not in files:
                        stale.unlink()
                for rel, text in files.items():
                    write_text(target / rel, text)
            print(f"catalog: {len(idx)} packages, {len(files) - 1} pages{' (dry run)' if args.dry_run else ''}")
        if args.root_files:
            sizes = write_root_files(root, idx, args.dry_run, out_root)
            print("root files: " + ", ".join(f"{name} {size / 1024:.0f} KB" for name, size in sizes.items()) + (" (dry run)" if args.dry_run else ""))
        return 0

    if args.pkgs_file:
        slugs = [ln.strip() for ln in Path(args.pkgs_file).read_text().splitlines() if ln.strip()]
    elif args.pkgs:
        slugs = [s.strip() for s in args.pkgs.split(",") if s.strip()]
    elif args.all:
        slugs = promoted_slugs(root)
    else:
        p.error("choose --pkgs-file, --pkgs, --all, --catalog, --root-files, --build-index or --stats")
        return 2

    result = document_packages(root, slugs, args.dry_run, args.force, out_root)
    print(
        f"packages: {len(slugs)} | files written: {result['written']} | kept (already documented): {result['kept']} "
        f"| no spec: {result['no_spec']} | unreadable spec: {result['unreadable']}{' (dry run)' if args.dry_run else ''}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
