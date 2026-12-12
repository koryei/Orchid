---
name: apisguru-apis-azure-com-blueprint-blueprintdefinition-2018-38745
description: Call the BlueprintClient API (version 2018-11-01-preview, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-blueprint-blueprintdefinition-2018-11-01-preview-swagger. Use when a task mentions BlueprintClient or operations such as BlueprintsList, BlueprintsGet, BlueprintsCreateOrUpdate.
---

# BlueprintClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BlueprintClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-blueprint-blueprintdefinition-2018-11-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-blueprint-blueprintdefinition-2018-11-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (14)

- `BlueprintsList` — `GET /{scope}/providers/Microsoft.Blueprint/blueprints`: List blueprint definitions.
- `BlueprintsGet` — `GET /{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}`: Get a blueprint definition.
- `BlueprintsCreateOrUpdate` — `PUT /{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}`: Create or update a blueprint definition.
- `BlueprintsDelete` — `DELETE /{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}`: Delete a blueprint definition.
- `ArtifactsList` — `GET /{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/artifacts`: List artifacts for a given blueprint definition.
- `ArtifactsGet` — `GET /{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/artifacts/{artifactName}`: Get a blueprint artifact.
- `ArtifactsCreateOrUpdate` — `PUT /{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/artifacts/{artifactName}`: Create or update blueprint artifact.
- `ArtifactsDelete` — `DELETE /{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/artifacts/{artifactName}`: Delete a blueprint artifact.
- `PublishedBlueprintsList` — `GET /{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions`: List published versions of given blueprint definition.
- `PublishedBlueprintsGet` — `GET /{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions/{versionId}`: Get a published version of a blueprint definition.
- `PublishedBlueprintsCreate` — `PUT /{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions/{versionId}`: Publish a new version of the blueprint definition with the latest artifacts.
- `PublishedBlueprintsDelete` — `DELETE /{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions/{versionId}`: Delete a published version of a blueprint definition.
- `PublishedArtifactsList` — `GET /{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions/{versionId}/artifacts`: List artifacts for a version of a published blueprint definition.
- `PublishedArtifactsGet` — `GET /{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions/{versionId}/artifacts/{artifactName}`: Get an artifact for a published blueprint definition.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-blueprint-blueprintdefinition-2018-11-01-preview-swagger/`.
