---
name: apisguru-apis-gov-bc-ca-bcgnws-3-x-x-openapi
description: Call the BC Geographical Names Web Service - REST API API (version 3.x.x, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-gov.bc.ca-bcgnws-3.x.x-openapi. Use when a task mentions BC Geographical Names Web Service - REST API or operations such as GET /featureCategories, GET /featureClasses, GET /featureTypes.
---

# BC Geographical Names Web Service - REST API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BC Geographical Names Web Service - REST API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-gov.bc.ca-bcgnws-3.x.x-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-gov.bc.ca-bcgnws-3.x.x-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apps.gov.bc.ca/pub/bcgnws`.
4. Authentication: none declared in the OpenAPI document.

## Operations (14)

- `GET /featureCategories`: Get all feature categories
- `GET /featureClasses`: Get all feature classes
- `GET /featureTypes`: Get all feature types
- `GET /features/{featureId}`: Get a feature by its featureId
- `GET /nameAuthorities`: Get all name authorities
- `GET /names/changes`: Search for names with metadata changes in a given period
- `GET /names/decisions/recent`: Search for names affected by recent naming decision
- `GET /names/decisions/year`: Search for names affected by naming decisions in a given year
- `GET /names/inside`: Search in a geographic area
- `GET /names/near`: Search near to a geographic point
- `GET /names/notOfficial/search`: Search by name, limit to unofficial names only
- `GET /names/official/search`: Search by name, limit to official names only
- `GET /names/search`: Search by name
- `GET /names/{nameId}.{outputFormat}`: Get a name by its nameId

## Verify

Run `bun test` inside `packages/apisguru-apis-gov.bc.ca-bcgnws-3.x.x-openapi/`.
