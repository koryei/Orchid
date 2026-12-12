---
name: apisguru-apis-apisetu-gov-in-transport-3-0-0-openapi
description: Call the Ministry of Road Transport and Highways API (version 3.0.0, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apisetu.gov.in-transport-3.0.0-openapi. Use when a task mentions Ministry of Road Transport and Highways or operations such as drvlc, fitcer, rvcer.
---

# Ministry of Road Transport and Highways

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Ministry of Road Transport and Highways API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apisetu.gov.in-transport-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apisetu.gov.in-transport-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apisetu.gov.in/transport/v3`.
4. Authentication: API key (`apiKey`), API key (`clientId`).

## Operations (5)

- `drvlc` — `POST /drvlc/certificate`: Driving License
- `fitcer` — `POST /fitcer/certificate`: Fitness Certificate
- `rvcer` — `POST /rvcer/certificate`: Registration of Vehicles
- `vhinsc` — `POST /vhinsc/certificate`: Vehicle Insurance Certificate
- `vhtax` — `POST /vhtax/certificate`: Vehicle Tax Receipt

## Verify

Run `bun test` inside `packages/apisguru-apis-apisetu.gov.in-transport-3.0.0-openapi/`.
