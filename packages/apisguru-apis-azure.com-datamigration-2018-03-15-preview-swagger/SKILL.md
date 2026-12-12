---
name: apisguru-apis-azure-com-datamigration-2018-03-15-preview-swagger
description: Call the Azure Data Migration Service Resource Provider API (version 2018-03-15-preview, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-datamigration-2018-03-15-preview-swagger. Use when a task mentions Azure Data Migration Service Resource Provider or operations such as OperationsList, ServicesCheckNameAvailability, UsagesList.
---

# Azure Data Migration Service Resource Provider

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Data Migration Service Resource Provider API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-datamigration-2018-03-15-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-datamigration-2018-03-15-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 26 shown)

- `OperationsList` — `GET /providers/Microsoft.DataMigration/operations`: Get available resource provider actions (operations)
- `ServicesCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.DataMigration/locations/{location}/checkNameAvailability`: Check name validity and availability
- `UsagesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataMigration/locations/{location}/usages`: Get resource quotas and usage information
- `ServicesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataMigration/services`: Get services in subscription
- `ResourceSkusListSkus` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataMigration/skus`: Get supported SKUs
- `ServicesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services`: Get services in resource group
- `ServicesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}`: Get DMS Service Instance
- `ServicesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}`: Create or update DMS Instance
- `ServicesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}`: Delete DMS Service Instance
- `ServicesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}`: Create or update DMS Service Instance
- `ServicesCheckChildrenNameAvailability` — `POST /subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/checkNameAvailability`: Check nested resource name validity and availability
- `ServicesCheckStatus` — `POST /subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/checkStatus`: Check service health status
- `ProjectsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/projects`: Get projects in a service
- `ProjectsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/projects/{projectName}`: Get project information
- `ProjectsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/projects/{projectName}`: Create or update project
- `ProjectsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/projects/{projectName}`: Delete project
- `ProjectsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/projects/{projectName}`: Update project
- `TasksList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/projects/{projectName}/tasks`: Get tasks in a service
- `TasksGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/projects/{projectName}/tasks/{taskName}`: Get task information
- `TasksCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/projects/{projectName}/tasks/{taskName}`: Create or update task
- `TasksDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/projects/{projectName}/tasks/{taskName}`: Delete task
- `TasksUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/projects/{projectName}/tasks/{taskName}`: Create or update task
- `TasksCancel` — `POST /subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/projects/{projectName}/tasks/{taskName}/cancel`: Cancel a task
- `ServicesListSkus` — `GET /subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/skus`: Get compatible SKUs
- `ServicesStart` — `POST /subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/start`: Start service

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-datamigration-2018-03-15-preview-swagger/`.
