---
name: apisguru-apis-image-charts-com-6-1-19-swagger
description: Call the Image-Charts API (version 6.1.19, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-image-charts.com-6.1.19-swagger. Use when a task mentions Image-Charts or operations such as getChart, getChartjs280.
---

# Image-Charts

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Image-Charts API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-image-charts.com-6.1.19-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-image-charts.com-6.1.19-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://image-charts.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `getChart` — `GET /chart`: Image-Charts API
- `getChartjs280` — `GET /chart.js/2.8.0`: Chart.js as image API

## Verify

Run `bun test` inside `packages/apisguru-apis-image-charts.com-6.1.19-swagger/`.
