---
name: apisguru-apis-azure-com-blueprint-blueprintdefinition-2017-5f0c3
description: Call the BlueprintClient API (version 2017-11-11-preview, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-blueprint-blueprintdefinition-2017-11-11-preview-swagger. Use when a task mentions BlueprintClient or operations such as OperationsList, BlueprintsList, BlueprintsGet.
---

# BlueprintClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BlueprintClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-blueprint-blueprintdefinition-2017-11-11-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-blueprint-blueprintdefinition-2017-11-11-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (15)

- `OperationsList` — `GET /providers/Microsoft.Blueprint/operations`: List all of the available operations the Blueprint resource provider supports.
- `BlueprintsList` — `GET /providers/Microsoft.Management/managementGroups/{managementGroupName}/providers/Microsoft.Blueprint/blueprints`: List Blueprint definitions within a Management Group.
- `BlueprintsGet` — `GET /providers/Microsoft.Management/managementGroups/{managementGroupName}/providers/Microsoft.Blueprint/blueprints/{blueprintName}`: Get a blueprint definition.
- `BlueprintsCreateOrUpdate` — `PUT /providers/Microsoft.Management/managementGroups/{managementGroupName}/providers/Microsoft.Blueprint/blueprints/{blueprintName}`: Create or update Blueprint definition.
- `BlueprintsDelete` — `DELETE /providers/Microsoft.Management/managementGroups/{managementGroupName}/providers/Microsoft.Blueprint/blueprints/{blueprintName}`: Delete a blueprint definition.
- `ArtifactsList` — `GET /providers/Microsoft.Management/managementGroups/{managementGroupName}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/artifacts`: List artifacts for a given Blueprint.
- `ArtifactsGet` — `GET /providers/Microsoft.Management/managementGroups/{managementGroupName}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/artifacts/{artifactName}`: Get a Blueprint artifact.
- `ArtifactsCreateOrUpdate` — `PUT /providers/Microsoft.Management/managementGroups/{managementGroupName}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/artifacts/{artifactName}`: Create or update Blueprint artifact.
- `ArtifactsDelete` — `DELETE /providers/Microsoft.Management/managementGroups/{managementGroupName}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/artifacts/{artifactName}`: Delete a Blueprint artifact.
- `PublishedBlueprintsList` — `GET /providers/Microsoft.Management/managementGroups/{managementGroupName}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions`: List published versions of given Blueprint.
- `PublishedBlueprintsGet` — `GET /providers/Microsoft.Management/managementGroups/{managementGroupName}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions/{versionId}`: Get a published Blueprint.
- `PublishedBlueprintsCreate` — `PUT /providers/Microsoft.Management/managementGroups/{managementGroupName}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions/{versionId}`: Publish a new version of the Blueprint with the latest artifacts.
- `PublishedBlueprintsDelete` — `DELETE /providers/Microsoft.Management/managementGroups/{managementGroupName}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions/{versionId}`: Delete a published Blueprint.
- `PublishedArtifactsList` — `GET /providers/Microsoft.Management/managementGroups/{managementGroupName}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions/{versionId}/artifacts`: List artifacts for a published Blueprint.
- `PublishedArtifactsGet` — `GET /providers/Microsoft.Management/managementGroups/{managementGroupName}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions/{versionId}/artifacts/{artifactName}`: Get an artifact for a published Blueprint.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-blueprint-blueprintdefinition-2017-11-11-preview-swagger/`.
