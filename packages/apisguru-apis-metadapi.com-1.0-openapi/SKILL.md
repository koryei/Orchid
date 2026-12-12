---
name: apisguru-apis-metadapi-com-1-0-openapi
description: Call the Zip Code Data API API (version 1.0, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-metadapi.com-1.0-openapi. Use when a task mentions Zip Code Data API or operations such as get-zipc-v1, get-distance, get-msagroups.
---

# Zip Code Data API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Zip Code Data API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-metadapi.com-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-metadapi.com-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://global.metadapi.com`.
4. Authentication: API key (`subscription-key`).

## Operations (7)

- `get-zipc-v1` — `GET /zipc/v1`: Validate License Key
- `get-distance` — `GET /zipc/v1/distance`: Distance Between 2 Zip Codes
- `get-msagroups` — `GET /zipc/v1/msagroups`: List All MSA Groups
- `get-msagroups-msacode` — `GET /zipc/v1/msagroups/{msaCode}`: Metro/Micro Statistical Area Details
- `get-radius` — `GET /zipc/v1/radius`: Zip Code Radius
- `get-zipcodes` — `GET /zipc/v1/zipcodes`: List all Zip Codes
- `get-zipcode` — `GET /zipc/v1/zipcodes/{zipcode}`: Zip Code Details

## Verify

Run `bun test` inside `packages/apisguru-apis-metadapi.com-1.0-openapi/`.
