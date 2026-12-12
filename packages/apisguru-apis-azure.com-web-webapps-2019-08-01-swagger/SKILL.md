---
name: apisguru-apis-azure-com-web-webapps-2019-08-01-swagger
description: Call the WebApps API Client API (version 2019-08-01, 363 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-web-webapps-2019-08-01-swagger. Use when a task mentions WebApps API Client or operations such as WebAppsList, WebAppsListByResourceGroup, WebAppsGet.
---

# WebApps API Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the WebApps API Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-web-webapps-2019-08-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-web-webapps-2019-08-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 363 shown)

- `WebAppsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/sites`: Get all apps for a subscription.
- `WebAppsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites`: Gets all web, mobile, and API apps in the specified resource group.
- `WebAppsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}`: Gets the details of a web, mobile, or API app.
- `WebAppsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}`: Creates a new web, mobile, or API app in an existing resource group, or updates an existing app.
- `WebAppsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}`: Deletes a web, mobile, or API app, or one of the deployment slots.
- `WebAppsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}`: Creates a new web, mobile, or API app in an existing resource group, or updates an existing app.
- `WebAppsAnalyzeCustomHostname` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/analyzeCustomHostname`: Analyze a custom hostname.
- `WebAppsApplySlotConfigToProduction` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/applySlotConfig`: Applies the configuration settings from the target slot onto the current slot.
- `WebAppsBackup` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/backup`: Creates a backup of an app.
- `WebAppsListBackups` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/backups`: Gets existing backups of an app.
- `WebAppsGetBackupStatus` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/backups/{backupId}`: Gets a backup of an app by its ID.
- `WebAppsDeleteBackup` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/backups/{backupId}`: Deletes a backup of an app by its ID.
- `WebAppsListBackupStatusSecrets` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/backups/{backupId}/list`: Gets status of a web app backup that may be in progress, including secrets associated with the…
- `WebAppsRestore` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/backups/{backupId}/restore`: Restores a specific backup to another app (or deployment slot, if specified).
- `WebAppsListConfigurations` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/config`: List the configurations of an app
- `WebAppsUpdateApplicationSettings` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/config/appsettings`: Replaces the application settings of an app.
- `WebAppsListApplicationSettings` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/config/appsettings/list`: Gets the application settings of an app.
- `WebAppsUpdateAuthSettings` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/config/authsettings`: Updates the Authentication / Authorization settings associated with web app.
- `WebAppsGetAuthSettings` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/config/authsettings/list`: Gets the Authentication/Authorization settings of an app.
- `WebAppsUpdateAzureStorageAccounts` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/config/azurestorageaccounts`: Updates the Azure storage account configurations of an app.
- `WebAppsListAzureStorageAccounts` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/config/azurestorageaccounts/list`: Gets the Azure storage account configurations of an app.
- `WebAppsUpdateBackupConfiguration` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/config/backup`: Updates the backup configuration of an app.
- `WebAppsDeleteBackupConfiguration` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/config/backup`: Deletes the backup configuration of an app.
- `WebAppsGetBackupConfiguration` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/config/backup/list`: Gets the backup configuration of an app.
- `WebAppsGetAppSettingsKeyVaultReferences` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/config/configreferences/appsettings`: Gets the config reference app settings and status of an app

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-web-webapps-2019-08-01-swagger/`.
