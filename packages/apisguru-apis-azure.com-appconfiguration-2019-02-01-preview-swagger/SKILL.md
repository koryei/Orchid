---
name: apisguru-apis-azure-com-appconfiguration-2019-02-01-previe-2af09
description: Call the AppConfigurationManagementClient API (version 2019-02-01-preview, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-appconfiguration-2019-02-01-preview-swagger. Use when a task mentions AppConfigurationManagementClient or operations such as OperationsList, OperationsCheckNameAvailability, ConfigurationStoresList.
---

# AppConfigurationManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AppConfigurationManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-appconfiguration-2019-02-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-appconfiguration-2019-02-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (11)

- `OperationsList` — `GET /providers/Microsoft.AppConfiguration/operations`: Lists the operations available from this provider.
- `OperationsCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.AppConfiguration/checkNameAvailability`: Checks whether the configuration store name is available for use.
- `ConfigurationStoresList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.AppConfiguration/configurationStores`: Lists the configuration stores for a given subscription.
- `ConfigurationStoresListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores`: Lists the configuration stores for a given resource group.
- `ConfigurationStoresGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}`: Gets the properties of the specified configuration store.
- `ConfigurationStoresCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}`: Creates a configuration store with the specified parameters.
- `ConfigurationStoresDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}`: Deletes a configuration store.
- `ConfigurationStoresUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}`: Updates a configuration store with the specified parameters.
- `ConfigurationStoresListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/ListKeys`: Lists the access key for the specified configuration store.
- `ConfigurationStoresRegenerateKey` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/RegenerateKey`: Regenerates an access key for the specified configuration store.
- `ConfigurationStoresListKeyValue` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/listKeyValue`: Lists a configuration store key-value.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-appconfiguration-2019-02-01-preview-swagger/`.
