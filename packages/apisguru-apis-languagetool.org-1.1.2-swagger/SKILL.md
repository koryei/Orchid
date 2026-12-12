---
name: apisguru-apis-languagetool-org-1-1-2-swagger
description: Call the LanguageTool API API (version 1.1.2, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-languagetool.org-1.1.2-swagger. Use when a task mentions LanguageTool API or operations such as POST /check, GET /languages, GET /words.
---

# LanguageTool API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the LanguageTool API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-languagetool.org-1.1.2-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-languagetool.org-1.1.2-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.languagetoolplus.com/v2`.
4. Authentication: none declared in the OpenAPI document.

## Operations (5)

- `POST /check`: Check a text
- `GET /languages`: Get a list of supported languages.
- `GET /words`: List words in dictionaries
- `POST /words/add`: Add word to a dictionary
- `POST /words/delete`: Remove word from a dictionary

## Verify

Run `bun test` inside `packages/apisguru-apis-languagetool.org-1.1.2-swagger/`.
