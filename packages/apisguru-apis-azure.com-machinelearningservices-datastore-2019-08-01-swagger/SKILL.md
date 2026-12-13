---
name: apisguru-apis-azure-com-machinelearningservices-datastore-170a3
description: Call the Azure Machine Learning Datastore Management Client API (version 2019-08-01, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-machinelearningservices-datastore-2019-08-01-swagger. Use when a task mentions Azure Machine Learning Datastore Management Client or operations such as List, Create, DeleteAll.
---

# Azure Machine Learning Datastore Management Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Machine Learning Datastore Management Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-machinelearningservices-datastore-2019-08-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-machinelearningservices-datastore-2019-08-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (8)

- `List` — `GET /datastore/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/datastores`: Get Datastores list.
- `Create` — `POST /datastore/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/datastores`: Create or update a Datastore.
- `DeleteAll` — `DELETE /datastore/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/datastores`: Delete all Datastores.
- `Get` — `GET /datastore/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/datastores/{name}`: Get Datastore details.
- `Update` — `PUT /datastore/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/datastores/{name}`: Update or create a Datastore.
- `Delete` — `DELETE /datastore/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/datastores/{name}`: Delete a Datastore.
- `GetDefault` — `GET /datastore/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/default`: Get the default Datastore.
- `SetDefault` — `PUT /datastore/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/default/{name}`: Set a default Datastore.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-machinelearningservices-datastore-2019-08-01-swagger/`.
