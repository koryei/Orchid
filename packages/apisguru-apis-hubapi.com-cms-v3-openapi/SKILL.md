---
name: apisguru-apis-hubapi-com-cms-v3-openapi
description: Call the CMS Domains API (version v3, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-hubapi.com-cms-v3-openapi. Use when a task mentions CMS Domains or operations such as get-/cms/v3/domains/getPage, get-/cms/v3/domains/{domainId}getById.
---

# CMS Domains

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CMS Domains API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-hubapi.com-cms-v3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-hubapi.com-cms-v3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.hubapi.com`.
4. Authentication: OAuth 2.0 (`oauth2`), OAuth 2.0 (`oauth2legacy`), API key (`privateapps`), API key (`privateappslegacy`).

## Operations (2)

- `get-/cms/v3/domains/getPage` — `GET /cms/v3/domains/`: Get current domains
- `get-/cms/v3/domains/{domainId}getById` — `GET /cms/v3/domains/{domainId}`: Get a single domain

## Verify

Run `bun test` inside `packages/apisguru-apis-hubapi.com-cms-v3-openapi/`.
