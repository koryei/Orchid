---
name: apisguru-apis-deeparteffects-com-2017-02-10t162446z-swagger
description: Call the Deep Art Effects API (version 2017-02-10T16:24:46Z, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-deeparteffects.com-2017-02-10t162446z-swagger. Use when a task mentions Deep Art Effects or operations such as GET /noauth/result, GET /noauth/styles, POST /noauth/upload.
---

# Deep Art Effects

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Deep Art Effects API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-deeparteffects.com-2017-02-10t162446z-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-deeparteffects.com-2017-02-10t162446z-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.deeparteffects.com/v1`.
4. Authentication: API key (`apikey`), API key (`sigv4`).

## Operations (3)

- `GET /noauth/result`
- `GET /noauth/styles`
- `POST /noauth/upload`

## Verify

Run `bun test` inside `packages/apisguru-apis-deeparteffects.com-2017-02-10t162446z-swagger/`.
