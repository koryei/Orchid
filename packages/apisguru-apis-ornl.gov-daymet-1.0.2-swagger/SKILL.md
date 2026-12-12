---
name: apisguru-apis-ornl-gov-daymet-1-0-2-swagger
description: Call the Daymet Single Pixel Extraction Tool API API (version 1.0.2, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ornl.gov-daymet-1.0.2-swagger. Use when a task mentions Daymet Single Pixel Extraction Tool API or operations such as GET /api/data, GET /preview, GET /send/saveData.
---

# Daymet Single Pixel Extraction Tool API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Daymet Single Pixel Extraction Tool API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ornl.gov-daymet-1.0.2-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ornl.gov-daymet-1.0.2-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://daymet.ornl.gov/single-pixel`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `GET /api/data`: Download Daymet Data
- `GET /preview`: Preview Daymet Data in a web browser
- `GET /send/saveData`: Download Daymet Data
- `GET /visualize`: Visualize Daymet Data in a web browser

## Verify

Run `bun test` inside `packages/apisguru-apis-ornl.gov-daymet-1.0.2-swagger/`.
