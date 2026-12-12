---
name: apisguru-apis-apisetu-gov-in-transportdh-3-0-0-openapi
description: Call the Transport Department, Dadra & Nagar Haveli API (version 3.0.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apisetu.gov.in-transportdh-3.0.0-openapi. Use when a task mentions Transport Department, Dadra & Nagar Haveli or operations such as drvlc, rvcer.
---

# Transport Department, Dadra & Nagar Haveli

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Transport Department, Dadra & Nagar Haveli API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apisetu.gov.in-transportdh-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apisetu.gov.in-transportdh-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apisetu.gov.in/transportdh/v3`.
4. Authentication: API key (`apiKey`), API key (`clientId`).

## Operations (2)

- `drvlc` — `POST /drvlc/certificate`: Driving License
- `rvcer` — `POST /rvcer/certificate`: Registration of Vehicles

## Verify

Run `bun test` inside `packages/apisguru-apis-apisetu.gov.in-transportdh-3.0.0-openapi/`.
