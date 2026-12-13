---
name: apisguru-apis-haloapi-com-ugc-1-0-swagger
description: Call the UGC API (version 1.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-haloapi.com-ugc-1.0-swagger. Use when a task mentions UGC or operations such as 58acde292109180bdcacc40d, 58acde292109180bdcacc40c, 58acde292109180bdcacc40f.
---

# UGC

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the UGC API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-haloapi.com-ugc-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-haloapi.com-ugc-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.haloapi.com/ugc`.
4. Authentication: API key (`apiKeyHeader`), API key (`apiKeyQuery`).

## Operations (4)

- `58acde292109180bdcacc40d` — `GET /h5/players/{player}/gamevariants`: Halo 5 - Player Game Variants
- `58acde292109180bdcacc40c` — `GET /h5/players/{player}/gamevariants/{variant}`: Halo 5 - Player Game Variant
- `58acde292109180bdcacc40f` — `GET /h5/players/{player}/mapvariants`: Halo 5 - Player Map Variants
- `58acde292109180bdcacc40e` — `GET /h5/players/{player}/mapvariants/{variant}`: Halo 5 - Player Map Variant

## Verify

Run `bun test` inside `packages/apisguru-apis-haloapi.com-ugc-1.0-swagger/`.
