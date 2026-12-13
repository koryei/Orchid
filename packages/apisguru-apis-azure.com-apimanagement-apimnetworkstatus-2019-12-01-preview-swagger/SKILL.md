---
name: apisguru-apis-azure-com-apimanagement-apimnetworkstatus-20-5a942
description: Call the ApiManagementClient API (version 2019-12-01-preview, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-apimanagement-apimnetworkstatus-2019-12-01-preview-swagger. Use when a task mentions ApiManagementClient or operations such as NetworkStatusListByLocation, NetworkStatusListByService.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-apimanagement-apimnetworkstatus-2019-12-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-apimanagement-apimnetworkstatus-2019-12-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (2)

- `NetworkStatusListByLocation` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/locations/{locationName}/networkstatus`: Gets the Connectivity Status to the external resources on which the Api Management service depends…
- `NetworkStatusListByService` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/networkstatus`: Gets the Connectivity Status to the external resources on which the Api Management service depends…

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-apimanagement-apimnetworkstatus-2019-12-01-preview-swagger/`.
