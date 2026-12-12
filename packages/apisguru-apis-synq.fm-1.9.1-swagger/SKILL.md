---
name: apisguru-apis-synq-fm-1-9-1-swagger
description: Call the SYNQ Video API (version 1.9.1, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-synq.fm-1.9.1-swagger. Use when a task mentions SYNQ Video or operations such as create, details, query.
---

# SYNQ Video

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SYNQ Video API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-synq.fm-1.9.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-synq.fm-1.9.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.synq.fm/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (7)

- `create` — `POST /video/create`: Create a new video, optionally setting some metadata fields.
- `details` — `POST /video/details`: Return details about a video.
- `query` — `POST /video/query`: Perform a JavaScript query to return video objects matching any desired criteria.
- `stream` — `POST /video/stream`: Returns urls for streaming.
- `update` — `POST /video/update`: Update a video's metadata.
- `upload` — `POST /video/upload`: Return parameters needed for uploading a video file.
- `uploader` — `POST /video/uploader`: Return embeddable url to an uploader widget

## Verify

Run `bun test` inside `packages/apisguru-apis-synq.fm-1.9.1-swagger/`.
