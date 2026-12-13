---
name: apisguru-apis-freesound-org-2-0-0-swagger
description: Call the Freesound API (version 2.0.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-freesound.org-2.0.0-swagger. Use when a task mentions Freesound or operations such as searchText, getSoundById.
---

# Freesound

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Freesound API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-freesound.org-2.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-freesound.org-2.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://www.freesound.org/apiv2`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `searchText` — `GET /search/text`: Search sounds
- `getSoundById` — `GET /sounds/{soundId}`: Details of a sound

## Verify

Run `bun test` inside `packages/apisguru-apis-freesound.org-2.0.0-swagger/`.
