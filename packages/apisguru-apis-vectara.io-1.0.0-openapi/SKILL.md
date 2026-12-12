---
name: apisguru-apis-vectara-io-1-0-0-openapi
description: Call the Vectara REST API API (version 1.0.0, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vectara.io-1.0.0-openapi. Use when a task mentions Vectara REST API or operations such as CreateCorpus, DeleteCorpus, Delete.
---

# Vectara REST API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Vectara REST API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vectara.io-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vectara.io-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.vectara.io`.
4. Authentication: API key (`ApiKeyAuth`), OAuth 2.0 (`oAuth`).

## Operations (9)

- `CreateCorpus` — `POST /v1/create-corpus`: Create Corpus
- `DeleteCorpus` — `POST /v1/delete-corpus`: Delete Corpus
- `Delete` — `POST /v1/delete-doc`: Delete
- `Index` — `POST /v1/index`: Index
- `ListCorpora` — `POST /v1/list-corpora`: List Corpora
- `Query` — `POST /v1/query`: Query
- `ResetCorpus` — `POST /v1/reset-corpus`: Reset Corpus
- `StreamQuery` — `POST /v1/stream-query`: Stream Query
- `FileUpload` — `POST /v1/upload`: File Upload

## Verify

Run `bun test` inside `packages/apisguru-apis-vectara.io-1.0.0-openapi/`.
