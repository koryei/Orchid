---
name: apisguru-apis-azure-com-powerbiembedded-2016-01-29-swagger
description: Call the Power BI Embedded Management Client API (version 2016-01-29, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-powerbiembedded-2016-01-29-swagger. Use when a task mentions Power BI Embedded Management Client or operations such as getAvailableOperations, WorkspaceCollectionscheckNameAvailability, WorkspaceCollectionslistBySubscription.
---

# Power BI Embedded Management Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Power BI Embedded Management Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-powerbiembedded-2016-01-29-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-powerbiembedded-2016-01-29-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (12)

- `getAvailableOperations` — `GET /providers/Microsoft.PowerBI/operations`: Indicates which operations can be performed by the Power BI Resource Provider.
- `WorkspaceCollectionscheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.PowerBI/locations/{location}/checkNameAvailability`: Verify the specified Power BI Workspace Collection name is valid and not already in use.
- `WorkspaceCollectionslistBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.PowerBI/workspaceCollections`: Retrieves all existing Power BI workspace collections in the specified subscription.
- `WorkspaceCollectionsmigrate` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/moveResources`: Migrates an existing Power BI Workspace Collection to a different resource group and/or…
- `WorkspaceCollectionslistByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBI/workspaceCollections`: Retrieves all existing Power BI workspace collections in the specified resource group.
- `WorkspaceCollectionsgetByName` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBI/workspaceCollections/{workspaceCollectionName}`: Retrieves an existing Power BI Workspace Collection.
- `WorkspaceCollectionscreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBI/workspaceCollections/{workspaceCollectionName}`: Creates a new Power BI Workspace Collection with the specified properties.
- `WorkspaceCollectionsdelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBI/workspaceCollections/{workspaceCollectionName}`: Delete a Power BI Workspace Collection.
- `WorkspaceCollectionsupdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBI/workspaceCollections/{workspaceCollectionName}`: Update an existing Power BI Workspace Collection with the specified properties.
- `WorkspaceCollectionsgetAccessKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBI/workspaceCollections/{workspaceCollectionName}/listKeys`: Retrieves the primary and secondary access keys for the specified Power BI Workspace Collection.
- `WorkspaceCollectionsregenerateKey` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBI/workspaceCollections/{workspaceCollectionName}/regenerateKey`: Regenerates the primary or secondary access key for the specified Power BI Workspace Collection.
- `WorkspacesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBI/workspaceCollections/{workspaceCollectionName}/workspaces`: Retrieves all existing Power BI workspaces in the specified workspace collection.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-powerbiembedded-2016-01-29-swagger/`.
