---
name: apisguru-apis-azure-com-azsadmin-network-2015-06-15-swagger
description: Call the NetworkAdminManagementClient API (version 2015-06-15, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-network-2015-06-15-swagger. Use when a task mentions NetworkAdminManagementClient or operations such as OnPremLocationsList, LocationsOperationResultsList, LocationsOperationsList.
---

# NetworkAdminManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkAdminManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-network-2015-06-15-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-network-2015-06-15-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://adminmanagement.local.azurestack.external`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `OnPremLocationsList` — `GET /providers/Microsoft.Network.Admin/locations`: Returns the list of supported locations
- `LocationsOperationResultsList` — `GET /providers/Microsoft.Network.Admin/locations/{location}/operationResults`: Returns the list of operation results for a location
- `LocationsOperationsList` — `GET /providers/Microsoft.Network.Admin/locations/{location}/operations`: Returns the list of support REST operations.
- `OperationsList` — `GET /providers/Microsoft.Network.Admin/operations`: Returns the list of support REST operations.
- `ResourceProviderStateGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network.Admin/adminOverview`: Get an overview of the state of the network resource provider.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-network-2015-06-15-swagger/`.
