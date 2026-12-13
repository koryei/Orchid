---
name: apisguru-apis-azure-com-analysisservices-2017-08-01-beta-swagger
description: Call the AzureAnalysisServices API (version 2017-08-01-beta, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-analysisservices-2017-08-01-beta-swagger. Use when a task mentions AzureAnalysisServices or operations such as OperationsList, ServersCheckNameAvailability, ServersListOperationResults.
---

# AzureAnalysisServices

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AzureAnalysisServices API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-analysisservices-2017-08-01-beta-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-analysisservices-2017-08-01-beta-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (16)

- `OperationsList` — `GET /providers/Microsoft.AnalysisServices/operations`: Lists all of the available consumption REST API operations.
- `ServersCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/locations/{location}/checkNameAvailability`: Check the name availability in the target location.
- `ServersListOperationResults` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/locations/{location}/operationresults/{operationId}`: List the result of the specified operation.
- `ServersListOperationStatuses` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/locations/{location}/operationstatuses/{operationId}`: List the status of operation.
- `ServersList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/servers`: Lists all the Analysis Services servers for the given subscription.
- `ServersListSkusForNew` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/skus`: Lists eligible SKUs for Analysis Services resource provider.
- `ServersListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers`: Gets all the Analysis Services servers for the given resource group.
- `ServersGetDetails` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}`: Gets details about the specified Analysis Services server.
- `ServersCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}`: Provisions the specified Analysis Services server based on the configuration specified in the…
- `ServersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}`: Deletes the specified Analysis Services server.
- `ServersUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}`: Updates the current state of the specified Analysis Services server.
- `ServersDissociateGateway` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}/dissociateGateway`: Dissociates a Unified Gateway associated with the server.
- `ServersListGatewayStatus` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}/listGatewayStatus`: Return the gateway status of the specified Analysis Services server instance.
- `ServersResume` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}/resume`: Resumes operation of the specified Analysis Services server instance.
- `ServersListSkusForExisting` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}/skus`: Lists eligible SKUs for an Analysis Services resource.
- `ServersSuspend` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}/suspend`: Suspends operation of the specified Analysis Services server instance.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-analysisservices-2017-08-01-beta-swagger/`.
