---
name: apisguru-apis-azure-com-compute-containerservice-2015-11-0-55ae6
description: Call the ContainerServiceClient API (version 2015-11-01-preview, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-compute-containerservice-2015-11-01-preview-swagger. Use when a task mentions ContainerServiceClient or operations such as ContainerServiceListByResourceGroup, ContainerServiceGet, ContainerServiceCreateOrUpdate.
---

# ContainerServiceClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ContainerServiceClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-compute-containerservice-2015-11-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-compute-containerservice-2015-11-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `ContainerServiceListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices`: The operation to list container services.
- `ContainerServiceGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}`: The operation to get a container service.
- `ContainerServiceCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}`: The operation to create or update a container service.
- `ContainerServiceDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}`: The operation to delete a container service.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-compute-containerservice-2015-11-01-preview-swagger/`.
