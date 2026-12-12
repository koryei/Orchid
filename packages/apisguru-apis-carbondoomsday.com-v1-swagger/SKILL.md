---
name: apisguru-apis-carbondoomsday-com-v1-swagger
description: Call the CarbonDoomsDay API (version v1, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-carbondoomsday.com-v1-swagger. Use when a task mentions CarbonDoomsDay or operations such as co2list, co2read.
---

# CarbonDoomsDay

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CarbonDoomsDay API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-carbondoomsday.com-v1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-carbondoomsday.com-v1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.carbondoomsday.com/api`.
4. Authentication: HTTP Basic (`basic`).

## Operations (2)

- `co2list` — `GET /co2/`: CO2 measurements from the Mauna Loa observatory.
- `co2read` — `GET /co2/{date}/`: CO2 measurements from the Mauna Loa observatory.

## Verify

Run `bun test` inside `packages/apisguru-apis-carbondoomsday.com-v1-swagger/`.
