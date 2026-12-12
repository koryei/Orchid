---
name: apisguru-apis-googleapis-com-contactcenterinsights-v1-openapi
description: Call the Contact Center AI Insights API API (version v1, 27 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-contactcenterinsights-v1-openapi. Use when a task mentions Contact Center AI Insights API or operations such as contactcenterinsights.projects.locations.issueModels.calculateIssueModelStats, contactcenterinsights.projects.locations.conversations.calculateStats, contactcenterinsights.projects.locations.views.get.
---

# Contact Center AI Insights API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Contact Center AI Insights API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-contactcenterinsights-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-contactcenterinsights-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://contactcenterinsights.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 27 shown)

- `contactcenterinsights.projects.locations.issueModels.calculateIssueModelStats` — `GET /v1/{issueModel}:calculateIssueModelStats`: Gets an issue model's statistics.
- `contactcenterinsights.projects.locations.conversations.calculateStats` — `GET /v1/{location}/conversations:calculateStats`: Gets conversation statistics.
- `contactcenterinsights.projects.locations.views.get` — `GET /v1/{name}`: Gets a view.
- `contactcenterinsights.projects.locations.views.delete` — `DELETE /v1/{name}`: Deletes a view.
- `contactcenterinsights.projects.locations.views.patch` — `PATCH /v1/{name}`: Updates a view.
- `contactcenterinsights.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `contactcenterinsights.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `contactcenterinsights.projects.locations.issueModels.deploy` — `POST /v1/{name}:deploy`: Deploys an issue model.
- `contactcenterinsights.projects.locations.issueModels.export` — `POST /v1/{name}:export`: Exports an issue model to the provided destination.
- `contactcenterinsights.projects.locations.issueModels.undeploy` — `POST /v1/{name}:undeploy`: Undeploys an issue model.
- `contactcenterinsights.projects.locations.conversations.analyses.list` — `GET /v1/{parent}/analyses`: Lists analyses.
- `contactcenterinsights.projects.locations.conversations.analyses.create` — `POST /v1/{parent}/analyses`: Creates an analysis.
- `contactcenterinsights.projects.locations.conversations.list` — `GET /v1/{parent}/conversations`: Lists conversations.
- `contactcenterinsights.projects.locations.conversations.create` — `POST /v1/{parent}/conversations`: Creates a conversation.
- `contactcenterinsights.projects.locations.conversations.bulkAnalyze` — `POST /v1/{parent}/conversations:bulkAnalyze`: Analyzes multiple conversations in a single request.
- `contactcenterinsights.projects.locations.conversations.bulkDelete` — `POST /v1/{parent}/conversations:bulkDelete`: Deletes multiple conversations in a single request.
- `contactcenterinsights.projects.locations.conversations.ingest` — `POST /v1/{parent}/conversations:ingest`: Imports conversations and processes them according to the user's configuration.
- `contactcenterinsights.projects.locations.conversations.upload` — `POST /v1/{parent}/conversations:upload`: Create a longrunning conversation upload operation.
- `contactcenterinsights.projects.locations.insightsdata.export` — `POST /v1/{parent}/insightsdata:export`: Export insights data to a destination defined in the request body.
- `contactcenterinsights.projects.locations.issueModels.list` — `GET /v1/{parent}/issueModels`: Lists issue models.
- `contactcenterinsights.projects.locations.issueModels.create` — `POST /v1/{parent}/issueModels`: Creates an issue model.
- `contactcenterinsights.projects.locations.issueModels.import` — `POST /v1/{parent}/issueModels:import`: Imports an issue model from a Cloud Storage bucket.
- `contactcenterinsights.projects.locations.issueModels.issues.list` — `GET /v1/{parent}/issues`: Lists issues.
- `contactcenterinsights.projects.locations.phraseMatchers.list` — `GET /v1/{parent}/phraseMatchers`: Lists phrase matchers.
- `contactcenterinsights.projects.locations.phraseMatchers.create` — `POST /v1/{parent}/phraseMatchers`: Creates a phrase matcher.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-contactcenterinsights-v1-openapi/`.
