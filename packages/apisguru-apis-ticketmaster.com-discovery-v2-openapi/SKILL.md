---
name: apisguru-apis-ticketmaster-com-discovery-v2-openapi
description: Call the Discovery API API (version v2, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ticketmaster.com-discovery-v2-openapi. Use when a task mentions Discovery API or operations such as find, get, GET /discovery/v2/classifications.
---

# Discovery API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Discovery API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ticketmaster.com-discovery-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ticketmaster.com-discovery-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//www.ticketmaster.com/discovery/v2`.
4. Authentication: none declared in the OpenAPI document.

## Operations (13)

- `find` — `GET /discovery/v2/attractions`: Attraction Search
- `get` — `GET /discovery/v2/attractions/{id}`: Get Attraction Details
- `GET /discovery/v2/classifications`: Classification Search
- `getGenre` — `GET /discovery/v2/classifications/genres/{id}`: Get Genre Details
- `getSegment` — `GET /discovery/v2/classifications/segments/{id}`: Get Segment Details
- `getSubgenre` — `GET /discovery/v2/classifications/subgenres/{id}`: Get Sub-Genre Details
- `GET /discovery/v2/classifications/{id}`: Get Classification Details
- `GET /discovery/v2/events`: Event Search
- `GET /discovery/v2/events/{id}`: Get Event Details
- `getImages` — `GET /discovery/v2/events/{id}/images`: Get Event Images
- `GET /discovery/v2/suggest`: Find Suggest
- `GET /discovery/v2/venues`: Venue Search
- `GET /discovery/v2/venues/{id}`: Get Venue Details

## Verify

Run `bun test` inside `packages/apisguru-apis-ticketmaster.com-discovery-v2-openapi/`.
