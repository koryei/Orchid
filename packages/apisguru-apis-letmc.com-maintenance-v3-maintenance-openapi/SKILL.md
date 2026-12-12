---
name: apisguru-apis-letmc-com-maintenance-v3-maintenance-openapi
description: Call the agentOS API V3, Maintenance Call Group API (version v3-maintenance, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-letmc.com-maintenance-v3-maintenance-openapi. Use when a task mentions agentOS API V3, Maintenance Call Group or operations such as MaintenanceControllerCreateMaintenanceJob.
---

# agentOS API V3, Maintenance Call Group

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the agentOS API V3, Maintenance Call Group API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-letmc.com-maintenance-v3-maintenance-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-letmc.com-maintenance-v3-maintenance-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://live-api.letmc.com`.
4. Authentication: API key (`apiKey`), HTTP Basic (`basic`).

## Operations (1)

- `MaintenanceControllerCreateMaintenanceJob` — `POST /v3/maintenance/{shortName}/maintenance/{branchID}/createmaintenancejob`: Create a maintenance job for a specific branch

## Verify

Run `bun test` inside `packages/apisguru-apis-letmc.com-maintenance-v3-maintenance-openapi/`.
