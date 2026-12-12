---
name: apisguru-apis-bigdatacloud-net-1-0-0-openapi
description: Call the IP Geolocation API API (version 1.0.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-bigdatacloud.net-1.0.0-openapi. Use when a task mentions IP Geolocation API or operations such as ipGeolocationWithConfidenceAreaAndHazardReportApi, ipGeolocationWithConfidenceAreaApi.
---

# IP Geolocation API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the IP Geolocation API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-bigdatacloud.net-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-bigdatacloud.net-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.bigdatacloud.net`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `ipGeolocationWithConfidenceAreaAndHazardReportApi` — `GET /data/ip-geolocation-full`: IP Geolocation with Confidence Area and Hazard Report API
- `ipGeolocationWithConfidenceAreaApi` — `GET /data/ip-geolocation-with-confidence`: IP Geolocation with Confidence Area API

## Verify

Run `bun test` inside `packages/apisguru-apis-bigdatacloud.net-1.0.0-openapi/`.
