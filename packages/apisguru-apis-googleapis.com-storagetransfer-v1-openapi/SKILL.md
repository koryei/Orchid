---
name: apisguru-apis-googleapis-com-storagetransfer-v1-openapi
description: Call the Storage Transfer API API (version v1, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-storagetransfer-v1-openapi. Use when a task mentions Storage Transfer API or operations such as storagetransfer.googleServiceAccounts.get, storagetransfer.projects.agentPools.list, storagetransfer.projects.agentPools.create.
---

# Storage Transfer API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Storage Transfer API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-storagetransfer-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-storagetransfer-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://storagetransfer.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (15)

- `storagetransfer.googleServiceAccounts.get` — `GET /v1/googleServiceAccounts/{projectId}`: Returns the Google service account that is used by Storage Transfer Service to access buckets in…
- `storagetransfer.projects.agentPools.list` — `GET /v1/projects/{projectId}/agentPools`: Lists agent pools.
- `storagetransfer.projects.agentPools.create` — `POST /v1/projects/{projectId}/agentPools`: Creates an agent pool resource.
- `storagetransfer.transferJobs.list` — `GET /v1/transferJobs`: Lists transfer jobs.
- `storagetransfer.transferJobs.create` — `POST /v1/transferJobs`: Creates a transfer job that runs periodically.
- `storagetransfer.transferJobs.get` — `GET /v1/{jobName}`: Gets a transfer job.
- `storagetransfer.transferJobs.delete` — `DELETE /v1/{jobName}`: Deletes a transfer job.
- `storagetransfer.transferJobs.patch` — `PATCH /v1/{jobName}`: Updates a transfer job.
- `storagetransfer.transferJobs.run` — `POST /v1/{jobName}:run`: Starts a new operation for the specified transfer job.
- `storagetransfer.transferOperations.list` — `GET /v1/{name}`: Lists transfer operations.
- `storagetransfer.projects.agentPools.delete` — `DELETE /v1/{name}`: Deletes an agent pool.
- `storagetransfer.projects.agentPools.patch` — `PATCH /v1/{name}`: Updates an existing agent pool resource.
- `storagetransfer.transferOperations.cancel` — `POST /v1/{name}:cancel`: Cancels a transfer.
- `storagetransfer.transferOperations.pause` — `POST /v1/{name}:pause`: Pauses a transfer operation.
- `storagetransfer.transferOperations.resume` — `POST /v1/{name}:resume`: Resumes a transfer operation that is paused.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-storagetransfer-v1-openapi/`.
