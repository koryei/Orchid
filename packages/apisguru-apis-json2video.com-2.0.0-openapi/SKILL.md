---
name: apisguru-apis-json2video-com-2-0-0-openapi
description: Call the JSON2Video API API (version 2.0.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-json2video.com-2.0.0-openapi. Use when a task mentions JSON2Video API or operations such as getMovies, newMovie.
---

# JSON2Video API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the JSON2Video API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-json2video.com-2.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-json2video.com-2.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.json2video.com/v2`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `getMovies` — `GET /movies`: Get the status of your movies
- `newMovie` — `POST /movies`: Create a new movie

## Verify

Run `bun test` inside `packages/apisguru-apis-json2video.com-2.0.0-openapi/`.
