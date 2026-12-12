---
name: apisguru-apis-googleapis-com-dataportability-v1beta-openapi
description: Call the Data Portability API API (version v1beta, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-dataportability-v1beta-openapi. Use when a task mentions Data Portability API or operations such as dataportability.authorization.reset, dataportability.portabilityArchive.initiate, dataportability.archiveJobs.getPortabilityArchiveState.
---

# Data Portability API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Data Portability API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-dataportability-v1beta-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-dataportability-v1beta-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://dataportability.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (4)

- `dataportability.authorization.reset` — `POST /v1beta/authorization:reset`: Revokes OAuth tokens and resets exhausted scopes for a user/project pair.
- `dataportability.portabilityArchive.initiate` — `POST /v1beta/portabilityArchive:initiate`: Initiates a new Archive job for the Portability API.
- `dataportability.archiveJobs.getPortabilityArchiveState` — `GET /v1beta/{name}`: Retrieves the state of an Archive job for the Portability API.
- `dataportability.archiveJobs.retry` — `POST /v1beta/{name}:retry`: Retries a failed Portability Archive job.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-dataportability-v1beta-openapi/`.
