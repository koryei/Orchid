---
name: apisguru-apis-mtaa-api-herokuapp-com-1-0-openapi
description: Call the Mtaa API Documentation API (version 1.0, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mtaa-api.herokuapp.com-1.0-openapi. Use when a task mentions Mtaa API Documentation or operations such as Tanzania-regions, Districts-in-a-region, Wards-in-a-district.
---

# Mtaa API Documentation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Mtaa API Documentation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mtaa-api.herokuapp.com-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mtaa-api.herokuapp.com-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://mtaa-api.herokuapp.com/api`.
4. Authentication: none declared in the OpenAPI document.

## Operations (5)

- `Tanzania-regions` — `GET /{country}`: Returns all regions present in Tanzania
- `Districts-in-a-region` — `GET /{country}/{region}`: Returns all districts in region
- `Wards-in-a-district` — `GET /{country}/{region}/{district}`: Returns all wards in a district
- `streets-in-a-ward` — `GET /{country}/{region}/{district}/{ward}`: Returns all streets in a ward
- `neighborhood-in-a-street-` — `GET /{country}/{region}/{district}/{ward}/{street}`: Returns all neighborhood in a street

## Verify

Run `bun test` inside `packages/apisguru-apis-mtaa-api.herokuapp.com-1.0-openapi/`.
