---
name: apisguru-apis-azure-com-machinelearning-webservices-2017-0-43579
description: Call the Azure ML Web Services Management Client API (version 2017-01-01, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-machinelearning-webservices-2017-01-01-swagger. Use when a task mentions Azure ML Web Services Management Client or operations such as OperationsList, WebServicesListBySubscriptionId, WebServicesListByResourceGroup.
---

# Azure ML Web Services Management Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure ML Web Services Management Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-machinelearning-webservices-2017-01-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-machinelearning-webservices-2017-01-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (9)

- `OperationsList` — `GET /providers/Microsoft.MachineLearning/operations`: Lists all the available REST API operations.
- `WebServicesListBySubscriptionId` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearning/webServices`: Gets the web services in the specified subscription.
- `WebServicesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/webServices`: Gets the web services in the specified resource group.
- `WebServicesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/webServices/{webServiceName}`: Gets the Web Service Definition as specified by a subscription, resource group, and name.
- `WebServicesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/webServices/{webServiceName}`: Create or update a web service.
- `WebServicesRemove` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/webServices/{webServiceName}`: Deletes the specified web service.
- `WebServicesPatch` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/webServices/{webServiceName}`: Modifies an existing web service resource.
- `WebServicesCreateRegionalProperties` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/webServices/{webServiceName}/CreateRegionalBlob`: Creates an encrypted credentials parameter blob for the specified region.
- `WebServicesListKeys` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/webServices/{webServiceName}/listKeys`: Gets the access keys for the specified web service.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-machinelearning-webservices-2017-01-01-swagger/`.
