---
name: apisguru-apis-azure-com-mediaservices-mediagraphs-2019-09-3c01c
description: Call the Azure Media Services API (version 2019-09-01-preview, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-mediaservices-mediagraphs-2019-09-01-preview-swagger. Use when a task mentions Azure Media Services or operations such as MediaGraphsList, MediaGraphsGet, MediaGraphsCreateOrUpdate.
---

# Azure Media Services

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Media Services API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-mediaservices-mediagraphs-2019-09-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-mediaservices-mediagraphs-2019-09-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (8)

- `MediaGraphsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/mediaGraphs`: List Media Graphs
- `MediaGraphsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/mediaGraphs/{mediaGraphName}`: Get a Media Graph
- `MediaGraphsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/mediaGraphs/{mediaGraphName}`: Create or update a Media Graph
- `MediaGraphsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/mediaGraphs/{mediaGraphName}`: Delete a Media Graph
- `OperationResultsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/mediaGraphs/{mediaGraphName}/operationResults/{operationId}`: Get the operation result
- `OperationsStatusGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/mediaGraphs/{mediaGraphName}/operationsStatus/{operationId}`: Get the operation status
- `MediaGraphsStart` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/mediaGraphs/{mediaGraphName}/start`: Start a Media Graph
- `MediaGraphsStop` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/mediaGraphs/{mediaGraphName}/stop`: Stop a Media Graph

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-mediaservices-mediagraphs-2019-09-01-preview-swagger/`.
