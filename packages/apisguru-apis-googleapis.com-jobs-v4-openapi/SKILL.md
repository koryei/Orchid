---
name: apisguru-apis-googleapis-com-jobs-v4-openapi
description: Call the Cloud Talent Solution API API (version v4, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-jobs-v4-openapi. Use when a task mentions Cloud Talent Solution API or operations such as jobs.projects.tenants.jobs.get, jobs.projects.tenants.jobs.delete, jobs.projects.tenants.jobs.patch.
---

# Cloud Talent Solution API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Talent Solution API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-jobs-v4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-jobs-v4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://jobs.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (16)

- `jobs.projects.tenants.jobs.get` — `GET /v4/{name}`: Retrieves the specified job, whose status is OPEN or recently EXPIRED within the last 90 days.
- `jobs.projects.tenants.jobs.delete` — `DELETE /v4/{name}`: Deletes the specified job.
- `jobs.projects.tenants.jobs.patch` — `PATCH /v4/{name}`: Updates specified job.
- `jobs.projects.tenants.clientEvents.create` — `POST /v4/{parent}/clientEvents`: Report events issued when end user interacts with customer's application that uses Cloud Talent…
- `jobs.projects.tenants.companies.list` — `GET /v4/{parent}/companies`: Lists all companies associated with the project.
- `jobs.projects.tenants.companies.create` — `POST /v4/{parent}/companies`: Creates a new company entity.
- `jobs.projects.tenants.jobs.list` — `GET /v4/{parent}/jobs`: Lists jobs by filter.
- `jobs.projects.tenants.jobs.create` — `POST /v4/{parent}/jobs`: Creates a new job.
- `jobs.projects.tenants.jobs.batchCreate` — `POST /v4/{parent}/jobs:batchCreate`: Begins executing a batch create jobs operation.
- `jobs.projects.tenants.jobs.batchDelete` — `POST /v4/{parent}/jobs:batchDelete`: Begins executing a batch delete jobs operation.
- `jobs.projects.tenants.jobs.batchUpdate` — `POST /v4/{parent}/jobs:batchUpdate`: Begins executing a batch update jobs operation.
- `jobs.projects.tenants.jobs.search` — `POST /v4/{parent}/jobs:search`: Searches for jobs using the provided SearchJobsRequest.
- `jobs.projects.tenants.jobs.searchForAlert` — `POST /v4/{parent}/jobs:searchForAlert`: Searches for jobs using the provided SearchJobsRequest.
- `jobs.projects.tenants.list` — `GET /v4/{parent}/tenants`: Lists all tenants associated with the project.
- `jobs.projects.tenants.create` — `POST /v4/{parent}/tenants`: Creates a new tenant entity.
- `jobs.projects.tenants.completeQuery` — `GET /v4/{tenant}:completeQuery`: Completes the specified prefix with keyword suggestions.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-jobs-v4-openapi/`.
