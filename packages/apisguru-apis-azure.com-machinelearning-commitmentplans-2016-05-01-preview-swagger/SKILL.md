---
name: apisguru-apis-azure-com-machinelearning-commitmentplans-20-bfb03
description: Call the Azure ML Commitment Plans Management Client API (version 2016-05-01-preview, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-machinelearning-commitmentplans-2016-05-01-preview-swagger. Use when a task mentions Azure ML Commitment Plans Management Client or operations such as OperationsList, CommitmentPlansList, SkusList.
---

# Azure ML Commitment Plans Management Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure ML Commitment Plans Management Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-machinelearning-commitmentplans-2016-05-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-machinelearning-commitmentplans-2016-05-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (12)

- `OperationsList` — `GET /providers/Microsoft.MachineLearning/operations`: Lists all of the available Azure Machine Learning Studio Commitment Plan RP REST API operations.
- `CommitmentPlansList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearning/commitmentPlans`: Retrieve all Azure ML commitment plans in a subscription.
- `SkusList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearning/skus`: Lists the available commitment plan SKUs.
- `CommitmentPlansListInResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/commitmentPlans`: Retrieve all Azure ML commitment plans in a resource group.
- `CommitmentPlansGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/commitmentPlans/{commitmentPlanName}`: Retrieve an Azure ML commitment plan by its subscription, resource group and name.
- `CommitmentPlansCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/commitmentPlans/{commitmentPlanName}`: Create a new Azure ML commitment plan resource or updates an existing one.
- `CommitmentPlansRemove` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/commitmentPlans/{commitmentPlanName}`: Remove an existing Azure ML commitment plan.
- `CommitmentPlansPatch` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/commitmentPlans/{commitmentPlanName}`: Patch an existing Azure ML commitment plan resource.
- `CommitmentAssociationsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/commitmentPlans/{commitmentPlanName}/commitmentAssociations`: Get all commitment associations for a parent commitment plan.
- `CommitmentAssociationsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/commitmentPlans/{commitmentPlanName}/commitmentAssociations/{commitmentAssociationName}`: Get a commitment association.
- `CommitmentAssociationsMove` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/commitmentPlans/{commitmentPlanName}/commitmentAssociations/{commitmentAssociationName}/move`: Re-parent a commitment association from one commitment plan to another.
- `UsageHistoryList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/commitmentPlans/{commitmentPlanName}/usageHistory`: Retrieve the usage history for an Azure ML commitment plan.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-machinelearning-commitmentplans-2016-05-01-preview-swagger/`.
