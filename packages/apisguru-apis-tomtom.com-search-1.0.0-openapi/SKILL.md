---
name: apisguru-apis-tomtom-com-search-1-0-0-openapi
description: Call the Search API (version 1.0.0, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-tomtom.com-search-1.0.0-openapi. Use when a task mentions Search or operations such as GET /search/{versionNumber}/additionalData.{ext}, GET /search/{versionNumber}/cS/{category}.{ext}, GET /search/{versionNumber}/categorySearch/{query}.{ext}.
---

# Search

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Search API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-tomtom.com-search-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-tomtom.com-search-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.tomtom.com`.
4. Authentication: API key (`apikey`).

## Operations (19)

- `GET /search/{versionNumber}/additionalData.{ext}`: Additional Data
- `GET /search/{versionNumber}/cS/{category}.{ext}`: Low Bandwith Category Search
- `GET /search/{versionNumber}/categorySearch/{query}.{ext}`: Category Search
- `GET /search/{versionNumber}/geocode/{query}.{ext}`: Geocode
- `GET /search/{versionNumber}/geometryFilter.{ext}`: Geometry Filter
- `POST /search/{versionNumber}/geometryFilter.{ext}`: Geometry Filter
- `GET /search/{versionNumber}/geometrySearch/{query}.{ext}`: Geometry Search
- `POST /search/{versionNumber}/geometrySearch/{query}.{ext}`: Geometry Search
- `GET /search/{versionNumber}/nearbySearch/.{ext}`: Nearby Search
- `GET /search/{versionNumber}/poiSearch/{query}.{ext}`: Points of Interest Search
- `GET /search/{versionNumber}/reverseGeocode/crossStreet/{position}.{ext}`: Cross Street lookup
- `GET /search/{versionNumber}/reverseGeocode/{position}.{ext}`: Reverse Geocode
- `GET /search/{versionNumber}/routedFilter/{position}/{heading}.{ext}`: Routed Filter
- `POST /search/{versionNumber}/routedFilter/{position}/{heading}.{ext}`: Routed Filter
- `GET /search/{versionNumber}/routedSearch/{query}/{position}/{heading}.{ext}`: Routed Search
- `GET /search/{versionNumber}/s/{query}.{ext}`: Low bandwith Search
- `GET /search/{versionNumber}/search/{query}.{ext}`: Fuzzy Search
- `POST /search/{versionNumber}/searchAlongRoute/{query}.{ext}`: Along Route Search
- `GET /search/{versionNumber}/structuredGeocode.{ext}`: Structured Geocode

## Verify

Run `bun test` inside `packages/apisguru-apis-tomtom.com-search-1.0.0-openapi/`.
