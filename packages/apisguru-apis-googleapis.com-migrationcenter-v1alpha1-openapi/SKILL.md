---
name: apisguru-apis-googleapis-com-migrationcenter-v1alpha1-openapi
description: Call the Migration Center API API (version v1alpha1, 30 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-migrationcenter-v1alpha1-openapi. Use when a task mentions Migration Center API or operations such as migrationcenter.projects.locations.groups.addAssets, migrationcenter.projects.locations.groups.removeAssets, migrationcenter.projects.locations.sources.errorFrames.get.
---

# Migration Center API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Migration Center API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-migrationcenter-v1alpha1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-migrationcenter-v1alpha1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://migrationcenter.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 30 shown)

- `migrationcenter.projects.locations.groups.addAssets` — `POST /v1alpha1/{group}:addAssets`: Adds assets to a group.
- `migrationcenter.projects.locations.groups.removeAssets` — `POST /v1alpha1/{group}:removeAssets`: Removes assets from a group.
- `migrationcenter.projects.locations.sources.errorFrames.get` — `GET /v1alpha1/{name}`: Gets the details of an error frame.
- `migrationcenter.projects.locations.sources.delete` — `DELETE /v1alpha1/{name}`: Deletes a source.
- `migrationcenter.projects.locations.sources.patch` — `PATCH /v1alpha1/{name}`: Updates the parameters of a source.
- `migrationcenter.projects.locations.list` — `GET /v1alpha1/{name}/locations`: Lists information about the supported locations for this service.
- `migrationcenter.projects.locations.operations.list` — `GET /v1alpha1/{name}/operations`: Lists operations that match the specified filter in the request.
- `migrationcenter.projects.locations.operations.cancel` — `POST /v1alpha1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `migrationcenter.projects.locations.importJobs.run` — `POST /v1alpha1/{name}:run`: Runs an import job.
- `migrationcenter.projects.locations.importJobs.validate` — `POST /v1alpha1/{name}:validate`: Validates an import job.
- `migrationcenter.projects.locations.assets.list` — `GET /v1alpha1/{parent}/assets`: Lists all the assets in a given project and location.
- `migrationcenter.projects.locations.assets.aggregateValues` — `POST /v1alpha1/{parent}/assets:aggregateValues`: Aggregates the requested fields based on provided function.
- `migrationcenter.projects.locations.assets.batchDelete` — `POST /v1alpha1/{parent}/assets:batchDelete`: Deletes list of Assets.
- `migrationcenter.projects.locations.assets.batchUpdate` — `POST /v1alpha1/{parent}/assets:batchUpdate`: Updates the parameters of a list of assets.
- `migrationcenter.projects.locations.assets.reportAssetFrames` — `POST /v1alpha1/{parent}/assets:reportAssetFrames`: Reports a set of frames.
- `migrationcenter.projects.locations.sources.errorFrames.list` — `GET /v1alpha1/{parent}/errorFrames`: Lists all error frames in a given source and location.
- `migrationcenter.projects.locations.groups.list` — `GET /v1alpha1/{parent}/groups`: Lists all groups in a given project and location.
- `migrationcenter.projects.locations.groups.create` — `POST /v1alpha1/{parent}/groups`: Creates a new group in a given project and location.
- `migrationcenter.projects.locations.importJobs.importDataFiles.list` — `GET /v1alpha1/{parent}/importDataFiles`: List import data files.
- `migrationcenter.projects.locations.importJobs.importDataFiles.create` — `POST /v1alpha1/{parent}/importDataFiles`: Creates an import data file.
- `migrationcenter.projects.locations.importJobs.list` — `GET /v1alpha1/{parent}/importJobs`: Lists all import jobs.
- `migrationcenter.projects.locations.importJobs.create` — `POST /v1alpha1/{parent}/importJobs`: Creates an import job.
- `migrationcenter.projects.locations.preferenceSets.list` — `GET /v1alpha1/{parent}/preferenceSets`: Lists all the preference sets in a given project and location.
- `migrationcenter.projects.locations.preferenceSets.create` — `POST /v1alpha1/{parent}/preferenceSets`: Creates a new preference set in a given project and location.
- `migrationcenter.projects.locations.reportConfigs.list` — `GET /v1alpha1/{parent}/reportConfigs`: Lists ReportConfigs in a given project and location.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-migrationcenter-v1alpha1-openapi/`.
