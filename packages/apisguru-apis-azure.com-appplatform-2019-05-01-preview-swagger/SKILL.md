---
name: apisguru-apis-azure-com-appplatform-2019-05-01-preview-swagger
description: Call the AppPlatformManagementClient API (version 2019-05-01-preview, 33 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-appplatform-2019-05-01-preview-swagger. Use when a task mentions AppPlatformManagementClient or operations such as OperationsList, ServicesListBySubscription, ServicesCheckNameAvailability.
---

# AppPlatformManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AppPlatformManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-appplatform-2019-05-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-appplatform-2019-05-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 33 shown)

- `OperationsList` — `GET /providers/Microsoft.AppPlatform/operations`: Lists all of the available REST API operations of the Microsoft.AppPlatform provider.
- `ServicesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.AppPlatform/Spring`: Handles requests to list all resources in a subscription.
- `ServicesCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.AppPlatform/locations/{location}/checkNameAvailability`: Checks that the resource name is valid and is not already in use.
- `ServicesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring`: Handles requests to list all resources in a resource group.
- `ServicesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}`: Get a Service and its properties.
- `ServicesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}`: Create a new Service or update an exiting Service.
- `ServicesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}`: Operation to delete a Service.
- `ServicesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}`: Operation to update an exiting Service.
- `AppsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps`: Handles requests to list all resources in a Service.
- `AppsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}`: Get an App and its properties.
- `AppsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}`: Create a new App or update an exiting App.
- `AppsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}`: Operation to delete an App.
- `AppsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}`: Operation to update an exiting App.
- `BindingsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}/bindings`: Handles requests to list all resources in an App.
- `BindingsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}/bindings/{bindingName}`: Get a Binding and its properties.
- `BindingsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}/bindings/{bindingName}`: Create a new Binding or update an exiting Binding.
- `BindingsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}/bindings/{bindingName}`: Operation to delete a Binding.
- `BindingsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}/bindings/{bindingName}`: Operation to update an exiting Binding.
- `DeploymentsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}/deployments`: Handles requests to list all resources in an App.
- `DeploymentsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}/deployments/{deploymentName}`: Get a Deployment and its properties.
- `DeploymentsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}/deployments/{deploymentName}`: Create a new Deployment or update an exiting Deployment.
- `DeploymentsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}/deployments/{deploymentName}`: Operation to delete a Deployment.
- `DeploymentsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}/deployments/{deploymentName}`: Operation to update an exiting Deployment.
- `DeploymentsGetLogFileUrl` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}/deployments/{deploymentName}/getLogFileUrl`: Get deployment log file URL
- `DeploymentsRestart` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}/apps/{appName}/deployments/{deploymentName}/restart`: Restart the deployment.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-appplatform-2019-05-01-preview-swagger/`.
