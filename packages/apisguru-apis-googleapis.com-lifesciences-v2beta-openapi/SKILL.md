---
name: apisguru-apis-googleapis-com-lifesciences-v2beta-openapi
description: Call the Cloud Life Sciences API API (version v2beta, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-lifesciences-v2beta-openapi. Use when a task mentions Cloud Life Sciences API or operations such as lifesciences.projects.locations.operations.get, lifesciences.projects.locations.list, lifesciences.projects.locations.operations.list.
---

# Cloud Life Sciences API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Life Sciences API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-lifesciences-v2beta-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-lifesciences-v2beta-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://lifesciences.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (5)

- `lifesciences.projects.locations.operations.get` — `GET /v2beta/{name}`: Gets the latest state of a long-running operation.
- `lifesciences.projects.locations.list` — `GET /v2beta/{name}/locations`: Lists information about the supported locations for this service.
- `lifesciences.projects.locations.operations.list` — `GET /v2beta/{name}/operations`: Lists operations that match the specified filter in the request.
- `lifesciences.projects.locations.operations.cancel` — `POST /v2beta/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `lifesciences.projects.locations.pipelines.run` — `POST /v2beta/{parent}/pipelines:run`: Runs a pipeline.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-lifesciences-v2beta-openapi/`.
