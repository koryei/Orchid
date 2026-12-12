---
name: apisguru-apis-azure-com-devops-2019-07-01-preview-swagger
description: Call the Azure DevOps API (version 2019-07-01-preview, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-devops-2019-07-01-preview-swagger. Use when a task mentions Azure DevOps or operations such as OperationsList, PipelineTemplateDefinitionsList, PipelinesListBySubscription.
---

# Azure DevOps

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure DevOps API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-devops-2019-07-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-devops-2019-07-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (8)

- `OperationsList` — `GET /providers/Microsoft.DevOps/operations`: Lists all the operations supported by Microsoft.DevOps resource provider.
- `PipelineTemplateDefinitionsList` — `GET /providers/Microsoft.DevOps/pipelineTemplateDefinitions`: Lists all pipeline templates which can be used to configure an Azure Pipeline.
- `PipelinesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DevOps/pipelines`: Lists all Azure Pipelines under the specified subscription.
- `PipelinesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevOps/pipelines`: Lists all Azure Pipelines under the specified resource group.
- `PipelinesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevOps/pipelines/{pipelineName}`: Gets an existing Azure Pipeline.
- `PipelinesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevOps/pipelines/{pipelineName}`: Creates or updates an Azure Pipeline.
- `PipelinesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevOps/pipelines/{pipelineName}`: Deletes an Azure Pipeline.
- `PipelinesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevOps/pipelines/{pipelineName}`: Updates the properties of an Azure Pipeline.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-devops-2019-07-01-preview-swagger/`.
