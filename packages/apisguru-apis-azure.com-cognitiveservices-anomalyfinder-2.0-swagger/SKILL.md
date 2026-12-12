---
name: apisguru-apis-azure-com-cognitiveservices-anomalyfinder-2-e4a80
description: Call the Anomaly Finder Client API (version 2.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cognitiveservices-anomalyfinder-2.0-swagger. Use when a task mentions Anomaly Finder Client or operations such as EntireDetect, LastDetect.
---

# Anomaly Finder Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Anomaly Finder Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cognitiveservices-anomalyfinder-2.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cognitiveservices-anomalyfinder-2.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: API key (`apiKeyHeader`).

## Operations (2)

- `EntireDetect` — `POST /timeseries/entire/detect`: Find anomalies for the entire series in batch.
- `LastDetect` — `POST /timeseries/last/detect`: Detect anomaly status of the latest point in time series.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cognitiveservices-anomalyfinder-2.0-swagger/`.
