---
name: apisguru-apis-apisetu-gov-in-labourbih-3-0-0-openapi
description: Call the Labour Resource Department, Bihar API (version 3.0.0, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apisetu.gov.in-labourbih-3.0.0-openapi. Use when a task mentions Labour Resource Department, Bihar or operations such as alimw, alsbl, alsfc.
---

# Labour Resource Department, Bihar

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Labour Resource Department, Bihar API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apisetu.gov.in-labourbih-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apisetu.gov.in-labourbih-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apisetu.gov.in/labourbih/v3`.
4. Authentication: API key (`apiKey`), API key (`clientId`).

## Operations (7)

- `alimw` — `POST /alimw/certificate`: Application for License for Inter State Migrant Workmen
- `alsbl` — `POST /alsbl/certificate`: Application/ License for Boilers
- `alsfc` — `POST /alsfc/certificate`: Application/ License for Factory
- `apptu` — `POST /apptu/certificate`: Application realted to Trade Unions
- `clcer` — `POST /clcer/certificate`: Registration Certificate for Contract Labour License
- `noocl` — `POST /noocl/certificate`: Notice of Closure
- `srcer` — `POST /srcer/certificate`: Registration Certificate of Shops And Commercial Establishment

## Verify

Run `bun test` inside `packages/apisguru-apis-apisetu.gov.in-labourbih-3.0.0-openapi/`.
