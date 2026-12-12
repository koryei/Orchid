---
name: apisguru-apis-gisgraphy-com-4-0-0-swagger
description: Call the Gisgraphy webservices API (version 4.0.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-gisgraphy.com-4.0.0-swagger. Use when a task mentions Gisgraphy webservices or operations such as addressparsing, fulltxtsearch, geocode.
---

# Gisgraphy webservices

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Gisgraphy webservices API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-gisgraphy.com-4.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-gisgraphy.com-4.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://free.gisgraphy.com`.
4. Authentication: API key (`apikey`).

## Operations (6)

- `addressparsing` — `GET /addressparser/parse`: split a raw address into several parts
- `fulltxtsearch` — `GET /fulltext/search`: search for places by text around a GPS point
- `geocode` — `GET /geocoding/geocode`: Geocode an address
- `geoloc` — `GET /geoloc/search`: Geocode an address
- `reversegeocode` — `GET /reversegeocoding/reversegeocode`: Reverse geocode an address
- `streetsearch` — `GET /street/find`: Geocode an address

## Verify

Run `bun test` inside `packages/apisguru-apis-gisgraphy.com-4.0.0-swagger/`.
