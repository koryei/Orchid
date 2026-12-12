---
name: apisguru-apis-apisetu-gov-in-pblabour-3-0-0-openapi
description: Call the Department of Labour, Govt of Punjab, Punjab API (version 3.0.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apisetu.gov.in-pblabour-3.0.0-openapi. Use when a task mentions Department of Labour, Govt of Punjab, Punjab or operations such as alsfc, clcer, srcer.
---

# Department of Labour, Govt of Punjab, Punjab

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Department of Labour, Govt of Punjab, Punjab API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apisetu.gov.in-pblabour-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apisetu.gov.in-pblabour-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apisetu.gov.in/pblabour/v3`.
4. Authentication: API key (`apiKey`), API key (`clientId`).

## Operations (3)

- `alsfc` — `POST /alsfc/certificate`: Application/ License for Factory
- `clcer` — `POST /clcer/certificate`: Registration Certificate for Contract Labour License
- `srcer` — `POST /srcer/certificate`: Registration Certificate of Shops And Commercial Establishment

## Verify

Run `bun test` inside `packages/apisguru-apis-apisetu.gov.in-pblabour-3.0.0-openapi/`.
