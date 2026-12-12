---
name: apisguru-apis-azure-com-devtestlabs-dtl-2018-09-15-swagger
description: Call the DevTestLabsClient API (version 2018-09-15, 132 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-devtestlabs-dtl-2018-09-15-swagger. Use when a task mentions DevTestLabsClient or operations such as ProviderOperationsList, LabsListBySubscription, OperationsGet.
---

# DevTestLabsClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DevTestLabsClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-devtestlabs-dtl-2018-09-15-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-devtestlabs-dtl-2018-09-15-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 132 shown)

- `ProviderOperationsList` — `GET /providers/Microsoft.DevTestLab/operations`: Result of the request to list REST API operations
- `LabsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DevTestLab/labs`: List labs in a subscription.
- `OperationsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DevTestLab/locations/{locationName}/operations/{name}`: Get operation.
- `GlobalSchedulesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DevTestLab/schedules`: List schedules in a subscription.
- `LabsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs`: List labs in a resource group.
- `ArtifactSourcesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/artifactsources`: List artifact sources in a given lab.
- `ArmTemplatesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/artifactsources/{artifactSourceName}/armtemplates`: List azure resource manager templates in a given artifact source.
- `ArmTemplatesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/artifactsources/{artifactSourceName}/armtemplates/{name}`: Get azure resource manager template.
- `ArtifactsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/artifactsources/{artifactSourceName}/artifacts`: List artifacts in a given artifact source.
- `ArtifactsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/artifactsources/{artifactSourceName}/artifacts/{name}`: Get artifact.
- `ArtifactsGenerateArmTemplate` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/artifactsources/{artifactSourceName}/artifacts/{name}/generateArmTemplate`: Generates an ARM template for the given artifact, uploads the required files to a storage account…
- `ArtifactSourcesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/artifactsources/{name}`: Get artifact source.
- `ArtifactSourcesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/artifactsources/{name}`: Create or replace an existing artifact source.
- `ArtifactSourcesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/artifactsources/{name}`: Delete artifact source.
- `ArtifactSourcesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/artifactsources/{name}`: Allows modifying tags of artifact sources.
- `CostsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/costs/{name}`: Get cost.
- `CostsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/costs/{name}`: Create or replace an existing cost.
- `CustomImagesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/customimages`: List custom images in a given lab.
- `CustomImagesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/customimages/{name}`: Get custom image.
- `CustomImagesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/customimages/{name}`: Create or replace an existing custom image.
- `CustomImagesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/customimages/{name}`: Delete custom image.
- `CustomImagesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/customimages/{name}`: Allows modifying tags of custom images.
- `FormulasList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/formulas`: List formulas in a given lab.
- `FormulasGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/formulas/{name}`: Get formula.
- `FormulasCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/formulas/{name}`: Create or replace an existing formula.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-devtestlabs-dtl-2018-09-15-swagger/`.
