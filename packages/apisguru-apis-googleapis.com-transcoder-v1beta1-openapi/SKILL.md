---
name: apisguru-apis-googleapis-com-transcoder-v1beta1-openapi
description: Call the Transcoder API API (version v1beta1, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-transcoder-v1beta1-openapi. Use when a task mentions Transcoder API or operations such as transcoder.projects.locations.jobTemplates.get, transcoder.projects.locations.jobTemplates.delete, transcoder.projects.locations.jobTemplates.list.
---

# Transcoder API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Transcoder API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-transcoder-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-transcoder-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://transcoder.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (6)

- `transcoder.projects.locations.jobTemplates.get` — `GET /v1beta1/{name}`: Returns the job template data.
- `transcoder.projects.locations.jobTemplates.delete` — `DELETE /v1beta1/{name}`: Deletes a job template.
- `transcoder.projects.locations.jobTemplates.list` — `GET /v1beta1/{parent}/jobTemplates`: Lists job templates in the specified region.
- `transcoder.projects.locations.jobTemplates.create` — `POST /v1beta1/{parent}/jobTemplates`: Creates a job template in the specified region.
- `transcoder.projects.locations.jobs.list` — `GET /v1beta1/{parent}/jobs`: Lists jobs in the specified region.
- `transcoder.projects.locations.jobs.create` — `POST /v1beta1/{parent}/jobs`: Creates a job in the specified region.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-transcoder-v1beta1-openapi/`.
