---
name: apisguru-apis-azure-com-devtestlabs-dtl-2015-05-21-preview-5493c
description: Call the DevTestLabsClient API (version 2015-05-21-preview, 57 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-devtestlabs-dtl-2015-05-21-preview-swagger. Use when a task mentions DevTestLabsClient or operations such as LabListBySubscription, LabListByResourceGroup, ArtifactSourceList.
---

# DevTestLabsClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DevTestLabsClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-devtestlabs-dtl-2015-05-21-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-devtestlabs-dtl-2015-05-21-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`oauth2`).

## Operations (25 of 57 shown)

- `LabListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DevTestLab/labs`: List labs.
- `LabListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs`: List labs.
- `ArtifactSourceList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/artifactsources`: List artifact sources.
- `ArtifactList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/artifactsources/{artifactSourceName}/artifacts`: List artifacts.
- `ArtifactGetResource` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/artifactsources/{artifactSourceName}/artifacts/{name}`: Get artifact.
- `ArtifactGenerateArmTemplate` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/artifactsources/{artifactSourceName}/artifacts/{name}/generateArmTemplate`: Generates an ARM template for the given artifact, uploads the required files to a storage account…
- `ArtifactSourceGetResource` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/artifactsources/{name}`: Get artifact source.
- `ArtifactSourceCreateOrUpdateResource` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/artifactsources/{name}`: Create or replace an existing artifact source.
- `ArtifactSourceDeleteResource` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/artifactsources/{name}`: Delete artifact source.
- `ArtifactSourcePatchResource` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/artifactsources/{name}`: Modify properties of artifact sources.
- `CostInsightList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/costinsights`: List cost insights.
- `CostInsightGetResource` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/costinsights/{name}`: Get cost insight.
- `CostInsightRefreshData` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/costinsights/{name}/refreshData`: Refresh Lab's Cost Insight Data.
- `CostList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/costs`: List costs.
- `CostGetResource` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/costs/{name}`: Get cost.
- `CostRefreshData` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/costs/{name}/refreshData`: Refresh Lab's Cost Data.
- `CustomImageList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/customimages`: List custom images.
- `CustomImageGetResource` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/customimages/{name}`: Get custom image.
- `CustomImageCreateOrUpdateResource` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/customimages/{name}`: Create or replace an existing custom image.
- `CustomImageDeleteResource` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/customimages/{name}`: Delete custom image.
- `FormulaList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/formulas`: List formulas.
- `FormulaGetResource` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/formulas/{name}`: Get formula.
- `FormulaCreateOrUpdateResource` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/formulas/{name}`: Create or replace an existing Formula.
- `FormulaDeleteResource` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/formulas/{name}`: Delete formula.
- `GalleryImageList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/galleryimages`: List gallery images.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-devtestlabs-dtl-2015-05-21-preview-swagger/`.
