---
name: apisguru-apis-openfigi-com-1-4-0-openapi
description: Call the OpenFIGI API API (version 1.4.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-openfigi.com-1.4.0-openapi. Use when a task mentions OpenFIGI API or operations such as POST /mapping, GET /mapping/values/{key}.
---

# OpenFIGI API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the OpenFIGI API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-openfigi.com-1.4.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-openfigi.com-1.4.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.openfigi.com/{basePath}`.
4. Authentication: API key (`ApiKeyAuth`).

## Operations (2)

- `POST /mapping`: Allows mapping from third-party identifiers to FIGIs.
- `GET /mapping/values/{key}`: Get values for enum-like fields.

## Verify

Run `bun test` inside `packages/apisguru-apis-openfigi.com-1.4.0-openapi/`.
