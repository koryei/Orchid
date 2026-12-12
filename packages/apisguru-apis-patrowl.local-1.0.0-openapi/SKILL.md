---
name: apisguru-apis-patrowl-local-1-0-0-openapi
description: Call the Swagger API-REST for Patrowl Engines API (version 1.0.0, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-patrowl.local-1.0.0-openapi. Use when a task mentions Swagger API-REST for Patrowl Engines or operations such as getDefaultPage, CleanScansPage, CleanScanPage.
---

# Swagger API-REST for Patrowl Engines

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Swagger API-REST for Patrowl Engines API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-patrowl.local-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-patrowl.local-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://patrowl.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (14)

- `getDefaultPage` — `GET /`: Index page
- `CleanScansPage` — `GET /clean`: Clean all scans
- `CleanScanPage` — `GET /clean/{scanId}`: Clean scan
- `GetFindingPage` — `GET /getfindings/{scanId}`: Get findings on finished scans
- `getInfoPage` — `GET /info`: Engine info page
- `getLivenessPage` — `GET /liveness`: Liveness page
- `getReadinessPage` — `GET /readiness`: Readiness page
- `reloadConfigurationPage` — `GET /reloadconfig`: Configuration reloading page
- `StartScanPage` — `POST /startscan`: Start a new scan
- `StatusScansPage` — `GET /status`: Status on all scans
- `StatusScanPage` — `GET /status/{scanId}`: Status of a scan
- `StopScanPage` — `GET /stop/{scanId}`: Stop a scan
- `StopScansPage` — `GET /stopscans`: Stop all scans
- `getTestPage` — `GET /test`: Test page

## Verify

Run `bun test` inside `packages/apisguru-apis-patrowl.local-1.0.0-openapi/`.
