---
name: apisguru-apis-cloudrf-com-2-0-0-openapi
description: Call the Cloud-RF API API (version 2.0.0, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-cloudrf.com-2.0.0-openapi. Use when a task mentions Cloud-RF API or operations such as delete, deleteNetwork, export.
---

# Cloud-RF API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud-RF API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-cloudrf.com-2.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-cloudrf.com-2.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.cloudrf.com`.
4. Authentication: API key (`ApiKeyAuth`).

## Operations (11)

- `delete` — `GET /archive/delete`: Delete a calculation from the database.
- `deleteNetwork` — `GET /archive/delete/network`: Delete an entire network
- `export` — `GET /archive/export`: Export a calculation in a GIS file format
- `list` — `GET /archive/list`: List calculations from your archive
- `area` — `POST /area`: Create a point-to-multipoint heatmap
- `addClutter` — `POST /clutter/add`: Upload clutter data as GeoJSON
- `interference` — `GET /interference`: Find the best server for overlapping coverage
- `mesh` — `GET /mesh`: Merge sites into a super layer.
- `network` — `GET /network`: Find the best server for somewhere
- `path` — `POST /path`: Point-to-point path profile analysis (Tx to Rx)
- `points` — `POST /points`: Point-to-multipoint path profile analysis (Many Tx, one Rx)

## Verify

Run `bun test` inside `packages/apisguru-apis-cloudrf.com-2.0.0-openapi/`.
