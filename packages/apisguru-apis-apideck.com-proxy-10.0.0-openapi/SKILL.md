---
name: apisguru-apis-apideck-com-proxy-10-0-0-openapi
description: Call the Proxy API API (version 10.0.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apideck.com-proxy-10.0.0-openapi. Use when a task mentions Proxy API or operations such as getProxy, putProxy, postProxy.
---

# Proxy API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Proxy API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apideck.com-proxy-10.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apideck.com-proxy-10.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://unify.apideck.com`.
4. Authentication: API key (`apiKey`), API key (`applicationId`).

## Operations (6)

- `getProxy` — `GET /proxy`: GET
- `putProxy` — `PUT /proxy`: PUT
- `postProxy` — `POST /proxy`: POST
- `deleteProxy` — `DELETE /proxy`: DELETE
- `patchProxy` — `PATCH /proxy`: PATCH
- `optionsProxy` — `OPTIONS /proxy`: OPTIONS

## Verify

Run `bun test` inside `packages/apisguru-apis-apideck.com-proxy-10.0.0-openapi/`.
