---
name: apisguru-apis-mercedes-benz-com-diagnostics-1-0-swagger
description: Call the Remote Diagnostic Support API (version 1.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mercedes-benz.com-diagnostics-1.0-swagger. Use when a task mentions Remote Diagnostic Support or operations such as getDtcDataListByEcuUsingPOST, getDtcSnapshotReadoutsUsingPOST, getEcuDataListByVehicleIdUsingPOST.
---

# Remote Diagnostic Support

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Remote Diagnostic Support API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mercedes-benz.com-diagnostics-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mercedes-benz.com-diagnostics-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.mercedes-benz.com/remotediagnostictryout/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `getDtcDataListByEcuUsingPOST` — `POST /vehicles/{vehicleId}/dtcReadouts`: View the List of DTCs for specific vehicleId.
- `getDtcSnapshotReadoutsUsingPOST` — `POST /vehicles/{vehicleId}/ecuId/{ecuId}/dtcId/{dtcId}/dtcSnapshotReadouts`: View the List of DTC Snapshot for specific vehicleId.
- `getEcuDataListByVehicleIdUsingPOST` — `POST /vehicles/{vehicleId}/ecuReadouts`: View the List of ECU for specific vehicleId.
- `getResourceReadoutsUsingPOST` — `POST /vehicles/{vehicleId}/resourceReadouts`: View the List of resources

## Verify

Run `bun test` inside `packages/apisguru-apis-mercedes-benz.com-diagnostics-1.0-swagger/`.
