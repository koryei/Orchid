---
name: apisguru-apis-azure-com-dynamicstelemetry-2019-01-24-swagger
description: Call the Dynamics Telemetry API (version 2019-01-24, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-dynamicstelemetry-2019-01-24-swagger. Use when a task mentions Dynamics Telemetry or operations such as OperationsList.
---

# Dynamics Telemetry

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Dynamics Telemetry API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-dynamicstelemetry-2019-01-24-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-dynamicstelemetry-2019-01-24-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (1)

- `OperationsList` — `GET /providers/Microsoft.DynamicsTelemetry/operations`

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-dynamicstelemetry-2019-01-24-swagger/`.
