---
name: apisguru-apis-apple-com-sirikit-cloud-media-1-0-2-openapi
description: Call the SiriKit Cloud Media API (version 1.0.2, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apple.com-sirikit-cloud-media-1.0.2-openapi. Use when a task mentions SiriKit Cloud Media or operations such as extensionConfiguration, addMediaIntentHandling, playMediaIntentHandling.
---

# SiriKit Cloud Media

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SiriKit Cloud Media API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apple.com-sirikit-cloud-media-1.0.2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apple.com-sirikit-cloud-media-1.0.2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudextension-testservice.local/api`.
4. Authentication: none declared in the OpenAPI document.

## Operations (6)

- `extensionConfiguration` — `GET /configuration`: Configuration Resource
- `addMediaIntentHandling` — `POST /intent/addMedia`: addMedia
- `playMediaIntentHandling` — `POST /intent/playMedia`: playMedia
- `updateMediaAffinityIntentHandling` — `POST /intent/updateMediaAffinity`: updateMediaAffinity
- `playMediaOnQueue` — `POST /queues/playMedia`: playMedia
- `updateActivityOnQueue` — `POST /queues/updateActivity`: updateActivity

## Verify

Run `bun test` inside `packages/apisguru-apis-apple.com-sirikit-cloud-media-1.0.2-openapi/`.
