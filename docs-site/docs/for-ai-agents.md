---
title: For AI agents
description: The files an AI assistant should read to find, understand and run any Orchid package.
pageType: reference
---

Orchid is built to be read by machines as well as people. Start with the file that matches what you need.

| File | Use it to |
|---|---|
| [`llms.txt`](https://github.com/koryei/Orchid/blob/main/llms.txt) | Get a short, linked overview of the repository, following the llms.txt convention. |
| [`llms-full.txt`](https://github.com/koryei/Orchid/blob/main/llms-full.txt) | Read one entry per package, with its operations, in a single file. |
| [`AGENTS.md`](https://github.com/koryei/Orchid/blob/main/AGENTS.md) | Learn the repository layout, commands and conventions before changing anything. |
| [`packages.json`](https://github.com/koryei/Orchid/blob/main/packages.json) | Search every package by name, title, authentication and size, and read how to launch it. |
| [`CATALOG.md`](https://github.com/koryei/Orchid/blob/main/CATALOG.md) | Browse every package in pages. |
| `packages/<name>/SKILL.md` | Learn how to use one package: setup, TypeScript, MCP and a machine-readable `Facts` block. |

This site also publishes its own `llms.txt`, and each page is available as plain Markdown.

## A typical agent workflow

1. Search `packages.json` for the API (match on `slug`, `title` or `description`).
2. Read that package's `SKILL.md`. The `Facts` block gives the client class, the operation count, the environment variables and the exact launch command.
3. Start the tools with `bun run scripts/orchid-mcp.ts <slug> --self-test`, then connect them with the MCP settings from the package README.
4. Report anything that does not work. Every number in the READMEs was measured by loading the package, so a mismatch is a bug.

## What is guaranteed

- Every package loads without errors and exposes its tools as `MCP_TOOLS`.
- Every client stays under 15 KB minified and gzipped.
- Credentials are never stored in this repository; they are always supplied through environment variables.
