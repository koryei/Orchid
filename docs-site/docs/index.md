---
title: Orchid
description: Zero-dependency TypeScript SDKs and MCP servers for @@PACKAGES@@ APIs, ready to use from code or from an AI assistant.
---

Orchid turns OpenAPI documents into small, ready-to-use tools. Each of the **@@PACKAGES@@ packages** in this repository is:

- a **TypeScript SDK** with no dependencies, built only on web standards (`fetch`, `URL`, `Headers`), that retries rate limits and temporary server errors;
- a set of **MCP tools** (the Model Context Protocol, the standard way for AI assistants to call outside services), each with a strict input check;
- a **README** for people and a **SKILL.md** for AI assistants.

Together the packages cover **@@OPERATIONS@@ API operations**, and every client is kept under 15 KB when minified and gzipped.

## Find the API you need

- Type its name into the search box above. Every package has its own page.
- Browse the [catalog](./catalog/index.md), which lists every package with its version, operation count and size.
- Or read the [list of all packages](./packages/index.md), grouped by first letter.

## Try one in two minutes

```bash
git clone https://github.com/koryei/Orchid.git
cd Orchid
bun install
bun run scripts/orchid-mcp.ts apisguru-apis-1forge.com-0.0.1-swagger --self-test
```

The last command loads the package and checks every one of its tools. The [Get started](./getting-started.md) page shows how to call a package from TypeScript, and the [MCP launcher](./mcp-launcher.md) page shows how to connect any package to Claude, Cursor or OpenCode.

## Built by a swarm

Orchid was produced by [Atrui](https://github.com/koryei/Orchid), a program that pools AI subscriptions and runs many coding agents side by side, each in its own copy of the repository, and keeps only the work whose tests pass. The [factory receipt](./factory-receipt.md) shows the measured result of that run.

## For AI assistants

Machine-readable entry points are listed on the [For AI agents](./for-ai-agents.md) page: `llms.txt`, `llms-full.txt`, `AGENTS.md` and `packages.json`.
