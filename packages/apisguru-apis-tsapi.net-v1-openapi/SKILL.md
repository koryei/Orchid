---
name: apisguru-apis-tsapi-net-v1-openapi
description: Call the TSAPI API (version v1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-tsapi.net-v1-openapi. Use when a task mentions TSAPI or operations such as GET /Surveys, GET /Surveys/{surveyId}/Interviews, GET /Surveys/{surveyId}/Metadata.
---

# TSAPI

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the TSAPI API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-tsapi.net-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-tsapi.net-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: API key (`basic`).

## Operations (3)

- `GET /Surveys`: Returns a list of available Surveys
- `GET /Surveys/{surveyId}/Interviews`: Fetches some interview records for a specific survey
- `GET /Surveys/{surveyId}/Metadata`: Fetches the metadata for a specific survey

## Verify

Run `bun test` inside `packages/apisguru-apis-tsapi.net-v1-openapi/`.
