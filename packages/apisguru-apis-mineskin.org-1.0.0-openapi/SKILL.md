---
name: apisguru-apis-mineskin-org-1-0-0-openapi
description: Call the MineSkin API API (version 1.0.0, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mineskin.org-1.0.0-openapi. Use when a task mentions MineSkin API or operations such as POST /generate/upload, POST /generate/url, POST /generate/user.
---

# MineSkin API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MineSkin API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mineskin.org-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mineskin.org-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.mineskin.org`.
4. Authentication: API key (`apiKey`), HTTP Bearer (`bearerAuth`).

## Operations (9)

- `POST /generate/upload`
- `POST /generate/url`
- `POST /generate/user`
- `GET /get/delay`
- `GET /get/id/{id}`: Deprecated.
- `GET /get/list/{page}`
- `GET /get/uuid/{uuid}`
- `GET /validate/name/{name}`
- `GET /validate/uuid/{uuid}`

## Verify

Run `bun test` inside `packages/apisguru-apis-mineskin.org-1.0.0-openapi/`.
