---
name: apisguru-apis-azure-com-cognitiveservices-anomalydetector-186e2
description: Call the Anomaly Detector Client API (version 1.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cognitiveservices-anomalydetector-1.0-swagger. Use when a task mentions Anomaly Detector Client or operations such as ChangePointDetect, EntireDetect, LastDetect.
---

# Anomaly Detector Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Anomaly Detector Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cognitiveservices-anomalydetector-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cognitiveservices-anomalydetector-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: API key (`apiKeyHeader`).

## Operations (3)

- `ChangePointDetect` — `POST /timeseries/changePoint/detect`: Detect change point for the entire series
- `EntireDetect` — `POST /timeseries/entire/detect`: Detect anomalies for the entire series in batch.
- `LastDetect` — `POST /timeseries/last/detect`: Detect anomaly status of the latest point in time series.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cognitiveservices-anomalydetector-1.0-swagger/`.
