---
name: apisguru-apis-elmah-io-v3-openapi
description: Call the elmah.io API API (version v3, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-elmah.io-v3-openapi. Use when a task mentions elmah.io API or operations such as DeploymentsGetAll, DeploymentsCreate, DeploymentsGet.
---

# elmah.io API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the elmah.io API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-elmah.io-v3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-elmah.io-v3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: API key (`apikey`).

## Operations (22)

- `DeploymentsGetAll` — `GET /v3/deployments`: Fetch a list of deployments.
- `DeploymentsCreate` — `POST /v3/deployments`: Create a new deployment.
- `DeploymentsGet` — `GET /v3/deployments/{id}`: Fetch a deployment by its ID.
- `DeploymentsDelete` — `DELETE /v3/deployments/{id}`: Delete a deployment by its ID.
- `HeartbeatsCreate` — `POST /v3/heartbeats/{logId}/{id}`: Create a new heartbeat.
- `LogsGetAll` — `GET /v3/logs`: Fetch a list of logs.
- `LogsCreate` — `POST /v3/logs`: Create a new log.
- `LogsGet` — `GET /v3/logs/{id}`: Fetch a log by its ID.
- `LogsDiagnose` — `GET /v3/logs/{id}/_diagnose`: Help diagnose logging problems.
- `LogsDisable` — `POST /v3/logs/{id}/_disable`: Disable a log by its ID.
- `LogsEnable` — `POST /v3/logs/{id}/_enable`: Enable a log by its ID.
- `MessagesGetAll` — `GET /v3/messages/{logId}`: Fetch messages from a log.
- `MessagesCreate` — `POST /v3/messages/{logId}`: Create a new message.
- `MessagesDeleteAll` — `DELETE /v3/messages/{logId}`: Deletes a list of messages by logid and query.
- `MessagesCreateBulk` — `POST /v3/messages/{logId}/_bulk`: Create one or more new messages.
- `MessagesFixAll` — `POST /v3/messages/{logId}/_fix`: Mark a list of messages as fixed by logid and query.
- `MessagesGet` — `GET /v3/messages/{logId}/{id}`: Fetch a message by its ID.
- `MessagesDelete` — `DELETE /v3/messages/{logId}/{id}`: Delete a message by its ID.
- `MessagesFix` — `POST /v3/messages/{logId}/{id}/_fix`: Fix a message by its ID.
- `MessagesHide` — `POST /v3/messages/{logId}/{id}/_hide`: Hide a message by its ID.
- `SourceMapsCreateOrUpdate` — `POST /v3/sourcemaps/{logId}`: Create or update a translation between a minified JavaScript path to the minified JavaScript and…
- `UptimeChecksGetAll` — `GET /v3/uptimechecks`: Fetch a list of uptime checks. Currently in closed beta. Get in contact to get access to this…

## Verify

Run `bun test` inside `packages/apisguru-apis-elmah.io-v3-openapi/`.
