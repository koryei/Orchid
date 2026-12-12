---
name: apisguru-apis-googleapis-com-playablelocations-v3-openapi
description: Call the Playable Locations API API (version v3, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-playablelocations-v3-openapi. Use when a task mentions Playable Locations API or operations such as playablelocations.logImpressions, playablelocations.logPlayerReports, playablelocations.samplePlayableLocations.
---

# Playable Locations API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Playable Locations API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-playablelocations-v3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-playablelocations-v3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://playablelocations.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (3)

- `playablelocations.logImpressions` — `POST /v3:logImpressions`: Logs new events when playable locations are displayed, and when they are interacted with.
- `playablelocations.logPlayerReports` — `POST /v3:logPlayerReports`: Logs bad playable location reports submitted by players.
- `playablelocations.samplePlayableLocations` — `POST /v3:samplePlayableLocations`: Returns a set of playable locations that lie within a specified area, that satisfy optional filter…

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-playablelocations-v3-openapi/`.
