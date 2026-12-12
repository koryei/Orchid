---
name: apisguru-apis-nlpcloud-io-1-0-0-openapi
description: Call the NLPCloud API (version 1.0.0, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nlpcloud.io-1.0.0-openapi. Use when a task mentions NLPCloud or operations such as readrootv1encorewebsmget, readdependenciesv1encorewebsmdependenciespost, readentitiesv1encorewebsmentitiespost.
---

# NLPCloud

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NLPCloud API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nlpcloud.io-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nlpcloud.io-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: HTTP Bearer (`bearerAuth`).

## Operations (5)

- `readrootv1encorewebsmget` — `GET /v1/en_core_web_sm/`: Read Root
- `readdependenciesv1encorewebsmdependenciespost` — `POST /v1/en_core_web_sm/dependencies`: Read Dependencies
- `readentitiesv1encorewebsmentitiespost` — `POST /v1/en_core_web_sm/entities`: Read Entities
- `readsentencedependenciesv1encorewebsmsentencedependenciespost` — `POST /v1/en_core_web_sm/sentence-dependencies`: Read Sentence Dependencies
- `readversionv1encorewebsmversionget` — `GET /v1/en_core_web_sm/version`: Read Version

## Verify

Run `bun test` inside `packages/apisguru-apis-nlpcloud.io-1.0.0-openapi/`.
