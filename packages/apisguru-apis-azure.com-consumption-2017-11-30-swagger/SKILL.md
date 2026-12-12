---
name: apisguru-apis-azure-com-consumption-2017-11-30-swagger
description: Call the ConsumptionManagementClient API (version 2017-11-30, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-consumption-2017-11-30-swagger. Use when a task mentions ConsumptionManagementClient or operations such as OperationsList, ReservationsDetailsList, ReservationsSummariesList.
---

# ConsumptionManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ConsumptionManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-consumption-2017-11-30-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-consumption-2017-11-30-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `OperationsList` — `GET /providers/Microsoft.Consumption/operations`: Lists all of the available consumption REST API operations.
- `ReservationsDetailsList` — `GET /{scope}/providers/Microsoft.Consumption/reservationDetails`: Lists the reservations details for provided date range.
- `ReservationsSummariesList` — `GET /{scope}/providers/Microsoft.Consumption/reservationSummaries`: Lists the reservations summaries for daily or monthly grain.
- `UsageDetailsList` — `GET /{scope}/providers/Microsoft.Consumption/usageDetails`: Lists the usage details for a scope by billing period.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-consumption-2017-11-30-swagger/`.
