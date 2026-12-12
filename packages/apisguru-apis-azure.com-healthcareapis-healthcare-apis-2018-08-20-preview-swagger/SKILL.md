---
name: apisguru-apis-azure-com-healthcareapis-healthcare-apis-201-5a606
description: Call the HealthcareApisClient API (version 2018-08-20-preview, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-healthcareapis-healthcare-apis-2018-08-20-preview-swagger. Use when a task mentions HealthcareApisClient or operations such as OperationsList, ServicesCheckNameAvailability, OperationResultsGet.
---

# HealthcareApisClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the HealthcareApisClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-healthcareapis-healthcare-apis-2018-08-20-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-healthcareapis-healthcare-apis-2018-08-20-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (9)

- `OperationsList` — `GET /providers/Microsoft.HealthcareApis/operations`: Lists all of the available Healthcare service REST API operations.
- `ServicesCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.HealthcareApis/checkNameAvailability`: Check if a service instance name is available.
- `OperationResultsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.HealthcareApis/locations/{locationName}/operationresults/{operationResultId}`: Get the operation result for a long running operation.
- `ServicesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.HealthcareApis/services`: Get all the service instances in a subscription.
- `ServicesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services`: Get all the service instances in a resource group.
- `ServicesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services/{resourceName}`: Get the metadata of a service instance.
- `ServicesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services/{resourceName}`: Create or update the metadata of a service instance.
- `ServicesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services/{resourceName}`: Delete a service instance.
- `ServicesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services/{resourceName}`: Update the metadata of a service instance.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-healthcareapis-healthcare-apis-2018-08-20-preview-swagger/`.
