---
name: apisguru-apis-googleapis-com-bigquerydatatransfer-v1-openapi
description: Call the BigQuery Data Transfer API API (version v1, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-bigquerydatatransfer-v1-openapi. Use when a task mentions BigQuery Data Transfer API or operations such as bigquerydatatransfer.projects.transferConfigs.runs.get, bigquerydatatransfer.projects.transferConfigs.runs.delete, bigquerydatatransfer.projects.transferConfigs.patch.
---

# BigQuery Data Transfer API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BigQuery Data Transfer API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-bigquerydatatransfer-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-bigquerydatatransfer-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://bigquerydatatransfer.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (14)

- `bigquerydatatransfer.projects.transferConfigs.runs.get` — `GET /v1/{name}`: Returns information about the particular transfer run.
- `bigquerydatatransfer.projects.transferConfigs.runs.delete` — `DELETE /v1/{name}`: Deletes the specified transfer run.
- `bigquerydatatransfer.projects.transferConfigs.patch` — `PATCH /v1/{name}`: Updates a data transfer configuration.
- `bigquerydatatransfer.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `bigquerydatatransfer.projects.locations.dataSources.checkValidCreds` — `POST /v1/{name}:checkValidCreds`: Returns true if valid credentials exist for the given data source and requesting user.
- `bigquerydatatransfer.projects.locations.enrollDataSources` — `POST /v1/{name}:enrollDataSources`: Enroll data sources in a user project.
- `bigquerydatatransfer.projects.locations.unenrollDataSources` — `POST /v1/{name}:unenrollDataSources`: Unenroll data sources in a user project.
- `bigquerydatatransfer.projects.locations.dataSources.list` — `GET /v1/{parent}/dataSources`: Lists supported data sources and returns their settings.
- `bigquerydatatransfer.projects.transferConfigs.runs.list` — `GET /v1/{parent}/runs`: Returns information about running and completed transfer runs.
- `bigquerydatatransfer.projects.transferConfigs.list` — `GET /v1/{parent}/transferConfigs`: Returns information about all transfer configs owned by a project in the specified location.
- `bigquerydatatransfer.projects.transferConfigs.create` — `POST /v1/{parent}/transferConfigs`: Creates a new data transfer configuration.
- `bigquerydatatransfer.projects.transferConfigs.runs.transferLogs.list` — `GET /v1/{parent}/transferLogs`: Returns log messages for the transfer run.
- `bigquerydatatransfer.projects.transferConfigs.scheduleRuns` — `POST /v1/{parent}:scheduleRuns`: Creates transfer runs for a time range starttime, endtime.
- `bigquerydatatransfer.projects.transferConfigs.startManualRuns` — `POST /v1/{parent}:startManualRuns`: Start manual transfer runs to be executed now with scheduletime equal to current time.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-bigquerydatatransfer-v1-openapi/`.
