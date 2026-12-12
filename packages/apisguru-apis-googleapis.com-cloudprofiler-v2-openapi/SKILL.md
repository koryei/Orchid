---
name: apisguru-apis-googleapis-com-cloudprofiler-v2-openapi
description: Call the Cloud Profiler API API (version v2, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudprofiler-v2-openapi. Use when a task mentions Cloud Profiler API or operations such as cloudprofiler.projects.profiles.patch, cloudprofiler.projects.profiles.list, cloudprofiler.projects.profiles.create.
---

# Cloud Profiler API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Profiler API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudprofiler-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudprofiler-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudprofiler.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (4)

- `cloudprofiler.projects.profiles.patch` — `PATCH /v2/{name}`: UpdateProfile updates the profile bytes and labels on the profile resource created in the online…
- `cloudprofiler.projects.profiles.list` — `GET /v2/{parent}/profiles`: Lists profiles which have been collected so far and for which the caller has permission to view.
- `cloudprofiler.projects.profiles.create` — `POST /v2/{parent}/profiles`: CreateProfile creates a new profile resource in the online mode.
- `cloudprofiler.projects.profiles.createOffline` — `POST /v2/{parent}/profiles:createOffline`: CreateOfflineProfile creates a new profile resource in the offline mode.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudprofiler-v2-openapi/`.
