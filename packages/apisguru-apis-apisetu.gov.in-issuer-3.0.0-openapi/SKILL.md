---
name: apisguru-apis-apisetu-gov-in-issuer-3-0-0-openapi
description: Call the DigiLocker Issuer APIs API (version 3.0.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apisetu.gov.in-issuer-3.0.0-openapi. Use when a task mentions DigiLocker Issuer APIs or operations such as Pull Doc, Pull Uri.
---

# DigiLocker Issuer APIs

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DigiLocker Issuer APIs API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apisetu.gov.in-issuer-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apisetu.gov.in-issuer-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `Your API URL`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `Pull Doc` — `POST /Your Pull DOC Request API Path`: Pull Doc Request API.
- `Pull Uri` — `POST /Your Pull URI Request API Path`: Pull URI Request API .

## Verify

Run `bun test` inside `packages/apisguru-apis-apisetu.gov.in-issuer-3.0.0-openapi/`.
