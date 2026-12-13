---
name: apisguru-apis-amazonaws-com-mwaa-2020-07-01-openapi
description: Call the AmazonMWAA API (version 2020-07-01, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-mwaa-2020-07-01-openapi. Use when a task mentions AmazonMWAA or operations such as CreateCliToken, GetEnvironment, CreateEnvironment.
---

# AmazonMWAA

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AmazonMWAA API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-mwaa-2020-07-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-mwaa-2020-07-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://airflow.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (11)

- `CreateCliToken` — `POST /clitoken/{Name}`: Creates a CLI token for the Airflow CLI.
- `GetEnvironment` — `GET /environments/{Name}`: Describes an Amazon Managed Workflows for Apache Airflow (MWAA) environment.
- `CreateEnvironment` — `PUT /environments/{Name}`: Creates an Amazon Managed Workflows for Apache Airflow (MWAA) environment.
- `DeleteEnvironment` — `DELETE /environments/{Name}`: Deletes an Amazon Managed Workflows for Apache Airflow (MWAA) environment.
- `UpdateEnvironment` — `PATCH /environments/{Name}`: Updates an Amazon Managed Workflows for Apache Airflow (MWAA) environment.
- `CreateWebLoginToken` — `POST /webtoken/{Name}`: Creates a web login token for the Airflow Web UI.
- `ListEnvironments` — `GET /environments`: Lists the Amazon Managed Workflows for Apache Airflow (MWAA) environments.
- `ListTagsForResource` — `GET /tags/{ResourceArn}`: Lists the key-value tag pairs associated to the Amazon Managed Workflows for Apache Airflow (MWAA)…
- `TagResource` — `POST /tags/{ResourceArn}`: Associates key-value tag pairs to your Amazon Managed Workflows for Apache Airflow (MWAA)…
- `PublishMetrics` — `POST /metrics/environments/{EnvironmentName}`: Internal only .
- `UntagResource` — `DELETE /tags/{ResourceArn}#tagKeys`: Removes key-value tag pairs associated to your Amazon Managed Workflows for Apache Airflow (MWAA)…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-mwaa-2020-07-01-openapi/`.
