---
name: apisguru-apis-ticketmaster-com-publish-v2-openapi
description: Call the ticketmaster publish api API (version v2, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ticketmaster.com-publish-v2-openapi. Use when a task mentions ticketmaster publish api or operations such as publishAttraction, patchAttraction, publishAttractionVideos.
---

# ticketmaster publish api

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ticketmaster publish api API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ticketmaster.com-publish-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ticketmaster.com-publish-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//www.ticketmaster.com/publish/v2`.
4. Authentication: none declared in the OpenAPI document.

## Operations (10)

- `publishAttraction` — `POST /publish/v2/attractions`: Publish an attractions
- `patchAttraction` — `PATCH /publish/v2/attractions/{id}`: Publish a patch on an attraction
- `publishAttractionVideos` — `POST /publish/v2/attractions/{id}/videos`: Publish a video on an attraction
- `publishEntitlements` — `POST /publish/v2/entitlements`: Publish entitlements on an entity
- `publishEvent` — `POST /publish/v2/events`: Publish an event
- `patchEvent` — `PATCH /publish/v2/events/{id}`: Publish a patch on an event
- `publishEventVideos` — `POST /publish/v2/events/{id}/videos`: Publish a video on an event
- `publishExtension` — `POST /publish/v2/extensions`: Publish extension on an entity
- `publishVenue` — `POST /publish/v2/venues`: Publish a venue
- `patchVenue` — `PATCH /publish/v2/venues/{id}`: Publish a patch on a venue

## Verify

Run `bun test` inside `packages/apisguru-apis-ticketmaster.com-publish-v2-openapi/`.
