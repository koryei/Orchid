---
name: apisguru-apis-tomtom-com-maps-1-0-0-openapi
description: Call the Maps API (version 1.0.0, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-tomtom.com-maps-1.0.0-openapi. Use when a task mentions Maps or operations such as GET /map/{versionNumber}/copyrights.{format}, GET /map/{versionNumber}/copyrights/caption.{format}, GET /map/{versionNumber}/copyrights/{minLon}/{minLat}/{maxLon}/{maxLat}.{format}.
---

# Maps

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Maps API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-tomtom.com-maps-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-tomtom.com-maps-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.tomtom.com`.
4. Authentication: API key (`apikey`).

## Operations (10)

- `GET /map/{versionNumber}/copyrights.{format}`: Copyrights whole world
- `GET /map/{versionNumber}/copyrights/caption.{format}`: Captions
- `GET /map/{versionNumber}/copyrights/{minLon}/{minLat}/{maxLon}/{maxLat}.{format}`: Copyrights bounding box
- `GET /map/{versionNumber}/copyrights/{zoom}/{X}/{Y}.{format}`: Copyrights tile
- `GET /map/{versionNumber}/staticimage`: Static Image
- `GET /map/{versionNumber}/tile/{layer}/{style}/{zoom}/{X}/{Y}.pbf`: Tile
- `GET /map/{versionNumber}/tile/{layer}/{style}/{zoom}/{X}/{Y}.{format}`: Tile
- `GetMap` — `GET /map/{versionNumber}/wms/`: GetMap
- `GetCapabilities` — `GET /map/{versionNumber}/wms//`: GetCapabilities
- `GET /map/{versionNumber}/wmts/{key}/{wmtsVersion}/WMTSCapabilities.xml`: WMTS

## Verify

Run `bun test` inside `packages/apisguru-apis-tomtom.com-maps-1.0.0-openapi/`.
