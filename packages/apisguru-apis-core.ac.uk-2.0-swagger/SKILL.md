---
name: apisguru-apis-core-ac-uk-2-0-swagger
description: Call the CORE API v2 API (version 2.0, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-core.ac.uk-2.0-swagger. Use when a task mentions CORE API v2 or operations such as nearDuplicateArticles, getArticleByCoreIdBatch, getArticleByCoreId.
---

# CORE API v2

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CORE API v2 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-core.ac.uk-2.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-core.ac.uk-2.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://core.ac.uk/api-v2`.
4. Authentication: API key (`apiKey`).

## Operations (18)

- `nearDuplicateArticles` — `POST /articles/dedup`: Get all near duplicate articles
- `getArticleByCoreIdBatch` — `POST /articles/get`: Batch operation for retrieving articles by CORE ID
- `getArticleByCoreId` — `GET /articles/get/{coreId}`: Get article by CORE ID
- `getArticlePdfByCoreId` — `GET /articles/get/{coreId}/download/pdf`: Get fulltext PDF by CORE ID
- `getArticleHistoryByCoreId` — `GET /articles/get/{coreId}/history`: Get article history by CORE ID
- `searchArticlesBatch` — `POST /articles/search`: Batch operation for search through articles
- `searchArticles` — `GET /articles/search/{query}`: Search through all documents
- `similarArticles` — `POST /articles/similar`: Get articles by similarity to a text
- `getJournalByIssnBatch` — `POST /journals/get`: Batch operation for retrieving journals by ISSN
- `getJournalByIssn` — `GET /journals/get/{issn}`: Find journal by ISSN
- `POST /journals/search`: Batch operation for search through journals
- `GET /journals/search/{query}`: Search through journals
- `getRepositoryByIdBatch` — `POST /repositories/get`: Batch operation for retrieving repositories by CORE repository ID
- `getRepositoryById` — `GET /repositories/get/{repositoryId}`: Get repository by CORE repository ID
- `POST /repositories/search`: Batch operation for searching through repositories
- `GET /repositories/search/{query}`: Search through all repositories
- `POST /search`: Batch operation for search through all resources
- `GET /search/{query}`: Search through all resources

## Verify

Run `bun test` inside `packages/apisguru-apis-core.ac.uk-2.0-swagger/`.
