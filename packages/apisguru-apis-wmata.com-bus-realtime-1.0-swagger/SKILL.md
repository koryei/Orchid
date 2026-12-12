---
name: apisguru-apis-wmata-com-bus-realtime-1-0-swagger
description: Call the Real-Time Bus Predictions API (version 1.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-wmata.com-bus-realtime-1.0-swagger. Use when a task mentions Real-Time Bus Predictions or operations such as 5476365e031f5909e4fe331e, 5476365e031f5909e4fe331d.
---

# Real-Time Bus Predictions

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Real-Time Bus Predictions API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-wmata.com-bus-realtime-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-wmata.com-bus-realtime-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.wmata.com/NextBusService.svc`.
4. Authentication: API key (`apiKeyHeader`), API key (`apiKeyQuery`).

## Operations (2)

- `5476365e031f5909e4fe331e` — `GET /Predictions`: XML - Next Buses
- `5476365e031f5909e4fe331d` — `GET /json/jPredictions`: JSON - Next Buses

## Verify

Run `bun test` inside `packages/apisguru-apis-wmata.com-bus-realtime-1.0-swagger/`.
