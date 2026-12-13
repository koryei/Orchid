---
name: apisguru-apis-azure-com-databox-2018-01-01-swagger
description: Call the DataBoxManagementClient API (version 2018-01-01, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-databox-2018-01-01-swagger. Use when a task mentions DataBoxManagementClient or operations such as OperationsList, JobsList, ServiceListAvailableSkus.
---

# DataBoxManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DataBoxManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-databox-2018-01-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-databox-2018-01-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (12)

- `OperationsList` — `GET /providers/Microsoft.DataBox/operations`: This method gets all the operations.
- `JobsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataBox/jobs`: Lists all the jobs available under the subscription.
- `ServiceListAvailableSkus` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.DataBox/locations/{location}/availableSkus`: This method provides the list of available skus for the given subscription and location.
- `ServiceValidateAddress` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.DataBox/locations/{location}/validateAddress`: This method validates the customer shipping address and provide alternate addresses if any.
- `JobsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs`: Lists all the jobs available under the given resource group.
- `JobsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}`: Gets information about the specified job.
- `JobsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}`: Creates a new job with the specified parameters.
- `JobsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}`: Deletes a job.
- `JobsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}`: Updates the properties of an existing job.
- `JobsBookShipmentPickUp` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}/bookShipmentPickUp`: Book shipment pick up.
- `JobsCancel` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}/cancel`: CancelJob.
- `JobsListCredentials` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}/listCredentials`: This method gets the unencrypted secrets related to the job.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-databox-2018-01-01-swagger/`.
