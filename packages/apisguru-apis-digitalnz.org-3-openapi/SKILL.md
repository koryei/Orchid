---
name: apisguru-apis-digitalnz-org-3-openapi
description: Call the DigitalNZ API API (version 3, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-digitalnz.org-3-openapi. Use when a task mentions DigitalNZ API or operations such as GET /records.{format}, GET /records/{recordid}.{format}, GET /records/{recordid}/morelikethis.{format}.
---

# DigitalNZ API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DigitalNZ API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-digitalnz.org-3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-digitalnz.org-3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.digitalnz.org`.
4. Authentication: API key (`ApiKeyAuth`).

## Operations (3)

- `GET /records.{format}`: Run queries against DigitalNZ metadata search service.
- `GET /records/{record_id}.{format}`: View metadata associated with a single record.
- `GET /records/{record_id}/more_like_this.{format}`: The "More Like This" call returns similar records to the specified ID.

## Verify

Run `bun test` inside `packages/apisguru-apis-digitalnz.org-3-openapi/`.
