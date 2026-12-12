---
name: apisguru-apis-amazonaws-com-cloudsearchdomain-2013-01-01-openapi
description: Call the Amazon CloudSearch Domain API (version 2013-01-01, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-cloudsearchdomain-2013-01-01-openapi. Use when a task mentions Amazon CloudSearch Domain or operations such as Search, Suggest, UploadDocuments.
---

# Amazon CloudSearch Domain

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon CloudSearch Domain API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-cloudsearchdomain-2013-01-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-cloudsearchdomain-2013-01-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://cloudsearchdomain.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (3)

- `Search` — `GET /2013-01-01/search#format=sdk&pretty=true&q`: Retrieves a list of documents that match the specified search criteria.
- `Suggest` — `GET /2013-01-01/suggest#format=sdk&pretty=true&q&suggester`: Retrieves autocomplete suggestions for a partial query string.
- `UploadDocuments` — `POST /2013-01-01/documents/batch#format=sdk&Content-Type`: Posts a batch of documents to a search domain for indexing.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-cloudsearchdomain-2013-01-01-openapi/`.
