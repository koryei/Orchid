---
name: apisguru-apis-wmata-com-rail-realtime-1-0-swagger
description: Call the Real-Time Rail Predictions API (version 1.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-wmata.com-rail-realtime-1.0-swagger. Use when a task mentions Real-Time Rail Predictions or operations such as 547636a6f918230da8553640, 547636a6f918230da855363f.
---

# Real-Time Rail Predictions

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Real-Time Rail Predictions API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-wmata.com-rail-realtime-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-wmata.com-rail-realtime-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.wmata.com/StationPrediction.svc`.
4. Authentication: API key (`apiKeyHeader`), API key (`apiKeyQuery`).

## Operations (2)

- `547636a6f918230da8553640` — `GET /GetPrediction/{StationCodes}`: XML - Next Trains
- `547636a6f918230da855363f` — `GET /json/GetPrediction/{StationCodes}`: JSON - Next Trains

## Verify

Run `bun test` inside `packages/apisguru-apis-wmata.com-rail-realtime-1.0-swagger/`.
