---
name: apisguru-apis-googleapis-com-datastore-v1beta1-openapi
description: Call the Cloud Datastore API API (version v1beta1, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-datastore-v1beta1-openapi. Use when a task mentions Cloud Datastore API or operations such as datastore.projects.export, datastore.projects.import.
---

# Cloud Datastore API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Datastore API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-datastore-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-datastore-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://datastore.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (2)

- `datastore.projects.export` — `POST /v1beta1/projects/{projectId}:export`: Exports a copy of all or a subset of entities from Google Cloud Datastore to another storage…
- `datastore.projects.import` — `POST /v1beta1/projects/{projectId}:import`: Imports entities into Google Cloud Datastore.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-datastore-v1beta1-openapi/`.
