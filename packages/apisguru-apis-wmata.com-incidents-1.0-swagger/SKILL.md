---
name: apisguru-apis-wmata-com-incidents-1-0-swagger
description: Call the Incidents API (version 1.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-wmata.com-incidents-1.0-swagger. Use when a task mentions Incidents or operations such as 54763641281d830c946a3d78, 54763641281d830c946a3d79, 54763641281d830c946a3d7a.
---

# Incidents

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Incidents API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-wmata.com-incidents-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-wmata.com-incidents-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.wmata.com/Incidents.svc`.
4. Authentication: API key (`apiKeyHeader`), API key (`apiKeyQuery`).

## Operations (6)

- `54763641281d830c946a3d78` — `GET /BusIncidents`: XML - Bus Incidents
- `54763641281d830c946a3d79` — `GET /ElevatorIncidents`: XML - Elevator/Escalator Outages
- `54763641281d830c946a3d7a` — `GET /Incidents`: XML - Rail Incidents
- `54763641281d830c946a3d75` — `GET /json/BusIncidents`: JSON - Bus Incidents
- `54763641281d830c946a3d76` — `GET /json/ElevatorIncidents`: JSON - Elevator/Escalator Outages
- `54763641281d830c946a3d77` — `GET /json/Incidents`: JSON - Rail Incidents

## Verify

Run `bun test` inside `packages/apisguru-apis-wmata.com-incidents-1.0-swagger/`.
