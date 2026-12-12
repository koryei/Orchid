---
name: apisguru-apis-azure-com-resources-deploymentscripts-2019-1-62ea8
description: Call the DeploymentScriptsClient API (version 2019-10-01-preview, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-resources-deploymentscripts-2019-10-01-preview-swagger. Use when a task mentions DeploymentScriptsClient or operations such as DeploymentScriptsListBySubscription, DeploymentScriptsListByResourceGroup, DeploymentScriptsGet.
---

# DeploymentScriptsClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DeploymentScriptsClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-resources-deploymentscripts-2019-10-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-resources-deploymentscripts-2019-10-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (8)

- `DeploymentScriptsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deploymentScripts`: Lists all deployment scripts for a given subscription.
- `DeploymentScriptsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts`: Lists deployments scripts.
- `DeploymentScriptsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts/{scriptName}`: Gets a deployment script with a given name.
- `DeploymentScriptsCreate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts/{scriptName}`: Creates a deployment script.
- `DeploymentScriptsDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts/{scriptName}`: Deletes a deployment script.
- `DeploymentScriptsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts/{scriptName}`: Updates deployment script tags with specified values.
- `DeploymentScriptsGetLogs` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts/{scriptName}/logs`: Gets deployment script logs for a given deployment script name.
- `DeploymentScriptsGetLogsDefault` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts/{scriptName}/logs/default`: Gets deployment script logs for a given deployment script name.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-resources-deploymentscripts-2019-10-01-preview-swagger/`.
