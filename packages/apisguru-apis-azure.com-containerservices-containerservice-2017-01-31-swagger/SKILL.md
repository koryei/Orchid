---
name: apisguru-apis-azure-com-containerservices-containerservice-9f908
description: Call the ContainerServiceClient API (version 2017-01-31, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-containerservices-containerservice-2017-01-31-swagger. Use when a task mentions ContainerServiceClient or operations such as ContainerServicesList, ContainerServicesListByResourceGroup, ContainerServicesGet.
---

# ContainerServiceClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ContainerServiceClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-containerservices-containerservice-2017-01-31-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-containerservices-containerservice-2017-01-31-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `ContainerServicesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices`: Gets a list of container services in the specified subscription.
- `ContainerServicesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices`: Gets a list of container services in the specified resource group.
- `ContainerServicesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}`: Gets the properties of the specified container service.
- `ContainerServicesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}`: Creates or updates a container service.
- `ContainerServicesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}`: Deletes the specified container service.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-containerservices-containerservice-2017-01-31-swagger/`.
