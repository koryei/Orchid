---
name: apisguru-apis-azure-com-logic-2015-02-01-preview-swagger
description: Call the LogicManagementClient API (version 2015-02-01-preview, 27 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-logic-2015-02-01-preview-swagger. Use when a task mentions LogicManagementClient or operations such as WorkflowsListBySubscription, WorkflowsListByResourceGroup, WorkflowsGet.
---

# LogicManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the LogicManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-logic-2015-02-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-logic-2015-02-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 27 shown)

- `WorkflowsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Logic/workflows`: Gets a list of workflows by subscription.
- `WorkflowsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows`: Gets a list of workflows by resource group.
- `WorkflowsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows/{workflowName}`: Gets a workflow.
- `WorkflowsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows/{workflowName}`: Creates or updates a workflow.
- `WorkflowsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows/{workflowName}`: Deletes a workflow.
- `WorkflowsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows/{workflowName}`: Updates a workflow.
- `WorkflowAccessKeysList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows/{workflowName}/accessKeys`: Gets a list of workflow access keys.
- `WorkflowAccessKeysGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows/{workflowName}/accessKeys/{accessKeyName}`: Gets a workflow access key.
- `WorkflowAccessKeysCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows/{workflowName}/accessKeys/{accessKeyName}`: Creates or updates a workflow access key.
- `WorkflowAccessKeysDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows/{workflowName}/accessKeys/{accessKeyName}`: Deletes a workflow access key.
- `WorkflowAccessKeysListSecretKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows/{workflowName}/accessKeys/{accessKeyName}/list`: Lists secret keys.
- `WorkflowAccessKeysRegenerateSecretKey` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows/{workflowName}/accessKeys/{accessKeyName}/regenerate`: Regenerates secret key.
- `WorkflowsDisable` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows/{workflowName}/disable`: Disables a workflow.
- `WorkflowsEnable` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows/{workflowName}/enable`: Enables a workflow.
- `WorkflowsRun` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows/{workflowName}/run`: Runs a workflow.
- `WorkflowRunsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows/{workflowName}/runs`: Gets a list of workflow runs.
- `WorkflowRunsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows/{workflowName}/runs/{runName}`: Gets a workflow run.
- `WorkflowRunActionsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows/{workflowName}/runs/{runName}/actions`: Gets a list of workflow run actions.
- `WorkflowRunActionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows/{workflowName}/runs/{runName}/actions/{actionName}`: Gets a workflow run action.
- `WorkflowRunsCancel` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows/{workflowName}/runs/{runName}/cancel`: Cancels a workflow run.
- `WorkflowTriggersList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows/{workflowName}/triggers/`: Gets a list of workflow triggers.
- `WorkflowTriggersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows/{workflowName}/triggers/{triggerName}`: Gets a workflow trigger.
- `WorkflowTriggerHistoriesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows/{workflowName}/triggers/{triggerName}/histories`: Gets a list of workflow trigger histories.
- `WorkflowTriggerHistoriesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows/{workflowName}/triggers/{triggerName}/histories/{historyName}`: Gets a workflow trigger history.
- `WorkflowTriggersRun` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows/{workflowName}/triggers/{triggerName}/run`: Runs a workflow trigger.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-logic-2015-02-01-preview-swagger/`.
