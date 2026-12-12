---
name: apisguru-apis-googleapis-com-documentai-v1beta2-openapi
description: Call the Cloud Document AI API API (version v1beta2, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-documentai-v1beta2-openapi. Use when a task mentions Cloud Document AI API or operations such as documentai.projects.operations.get, documentai.projects.locations.documents.batchProcess, documentai.projects.locations.documents.process.
---

# Cloud Document AI API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Document AI API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-documentai-v1beta2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-documentai-v1beta2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://documentai.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (3)

- `documentai.projects.operations.get` — `GET /v1beta2/{name}`: Gets the latest state of a long-running operation.
- `documentai.projects.locations.documents.batchProcess` — `POST /v1beta2/{parent}/documents:batchProcess`: LRO endpoint to batch process many documents.
- `documentai.projects.locations.documents.process` — `POST /v1beta2/{parent}/documents:process`: Processes a single document.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-documentai-v1beta2-openapi/`.
