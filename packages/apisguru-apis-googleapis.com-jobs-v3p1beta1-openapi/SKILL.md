---
name: apisguru-apis-googleapis-com-jobs-v3p1beta1-openapi
description: Call the Cloud Talent Solution API API (version v3p1beta1, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-jobs-v3p1beta1-openapi. Use when a task mentions Cloud Talent Solution API or operations such as jobs.projects.operations.get, jobs.projects.jobs.delete, jobs.projects.jobs.patch.
---

# Cloud Talent Solution API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Talent Solution API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-jobs-v3p1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-jobs-v3p1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://jobs.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (12)

- `jobs.projects.operations.get` — `GET /v3p1beta1/{name}`: Gets the latest state of a long-running operation.
- `jobs.projects.jobs.delete` — `DELETE /v3p1beta1/{name}`: Deletes the specified job.
- `jobs.projects.jobs.patch` — `PATCH /v3p1beta1/{name}`: Updates specified job.
- `jobs.projects.complete` — `GET /v3p1beta1/{name}:complete`: Completes the specified prefix with keyword suggestions.
- `jobs.projects.clientEvents.create` — `POST /v3p1beta1/{parent}/clientEvents`: Report events issued when end user interacts with customer's application that uses Cloud Talent…
- `jobs.projects.companies.list` — `GET /v3p1beta1/{parent}/companies`: Lists all companies associated with the service account.
- `jobs.projects.companies.create` — `POST /v3p1beta1/{parent}/companies`: Creates a new company entity.
- `jobs.projects.jobs.list` — `GET /v3p1beta1/{parent}/jobs`: Lists jobs by filter.
- `jobs.projects.jobs.create` — `POST /v3p1beta1/{parent}/jobs`: Creates a new job.
- `jobs.projects.jobs.batchDelete` — `POST /v3p1beta1/{parent}/jobs:batchDelete`: Deletes a list of Jobs by filter.
- `jobs.projects.jobs.search` — `POST /v3p1beta1/{parent}/jobs:search`: Searches for jobs using the provided SearchJobsRequest.
- `jobs.projects.jobs.searchForAlert` — `POST /v3p1beta1/{parent}/jobs:searchForAlert`: Searches for jobs using the provided SearchJobsRequest.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-jobs-v3p1beta1-openapi/`.
