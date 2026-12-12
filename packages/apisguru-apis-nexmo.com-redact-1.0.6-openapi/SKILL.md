---
name: apisguru-apis-nexmo-com-redact-1-0-6-openapi
description: Call the Redact API API (version 1.0.6, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nexmo.com-redact-1.0.6-openapi. Use when a task mentions Redact API or operations such as redact-message.
---

# Redact API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Redact API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nexmo.com-redact-1.0.6-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nexmo.com-redact-1.0.6-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.nexmo.com/v1/redact`.
4. Authentication: HTTP Basic (`basicAuth`).

## Operations (1)

- `redact-message` — `POST /transaction`: Redact a specific message

## Verify

Run `bun test` inside `packages/apisguru-apis-nexmo.com-redact-1.0.6-openapi/`.
