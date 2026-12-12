---
name: apisguru-apis-googleapis-com-displayvideo-v1dev-openapi
description: Call the Display & Video 360 API API (version v1dev, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-displayvideo-v1dev-openapi. Use when a task mentions Display & Video 360 API or operations such as displayvideo.media.download, displayvideo.media.upload, displayvideo.sdfdownloadtasks.operations.get.
---

# Display & Video 360 API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Display & Video 360 API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-displayvideo-v1dev-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-displayvideo-v1dev-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://displayvideo.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (3)

- `displayvideo.media.download` — `GET /download/{resourceName}`: Downloads media.
- `displayvideo.media.upload` — `POST /media/{resourceName}`: Uploads media.
- `displayvideo.sdfdownloadtasks.operations.get` — `GET /v1dev/{name}`: Gets the latest state of an asynchronous SDF download task operation.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-displayvideo-v1dev-openapi/`.
