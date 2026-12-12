---
name: apisguru-apis-meilisearch-com-1-0-0-openapi
description: Call the Meilisearch v1.1 API (version 1.0.0, 66 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-meilisearch.com-1.0.0-openapi. Use when a task mentions Meilisearch v1.1 or operations such as createADump, health, getIndexes.
---

# Meilisearch v1.1

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Meilisearch v1.1 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-meilisearch.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-meilisearch.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://localhost:7700/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 66 shown)

- `createADump` — `POST /dumps`: Create a dump
- `health` — `GET /health`: Health
- `getIndexes` — `GET /indexes`: Get indexes
- `createIndexWithPrimaryKey` — `POST /indexes`: Create index with primary key
- `showIndex` — `GET /indexes/books`: Show index
- `deleteAnIndex` — `DELETE /indexes/books`: Delete an index
- `updateIndex` — `PATCH /indexes/books`: Update index
- `getDocuments` — `GET /indexes/books/documents`: Get documents
- `addOrUpdateDocuments` — `PUT /indexes/books/documents`: Add or update documents
- `addOrReplaceDocuments` — `POST /indexes/books/documents`: Add or replace documents
- `deleteAllDocuments` — `DELETE /indexes/books/documents`: Delete all documents
- `deleteOneDocument` — `DELETE /indexes/books/documents/1`: Delete one document
- `getOneDocument` — `GET /indexes/books/documents/2`: Get one document
- `deleteDocuments` — `POST /indexes/books/documents/delete-batch`: Delete documents
- `searchInIndex` — `GET /indexes/books/search`: Search in index
- `searchInIndex1` — `POST /indexes/books/search`: Search in index
- `getAllSettings` — `GET /indexes/books/settings`: Get all settings
- `resetAllSettings` — `DELETE /indexes/books/settings`: Reset all settings
- `updateSettings` — `PATCH /indexes/books/settings`: Update settings
- `getDisplayedAttributes` — `GET /indexes/books/settings/displayed-attributes`: Get displayed attributes
- `updateDisplayedAttributes` — `PUT /indexes/books/settings/displayed-attributes`: Update displayed attributes
- `resetDisplayedAttributes` — `DELETE /indexes/books/settings/displayed-attributes`: Reset displayed attributes
- `getDistinctAttribute` — `GET /indexes/books/settings/distinct-attribute`: Get distinct attribute
- `updateDistinctAttribute` — `PUT /indexes/books/settings/distinct-attribute`: Update distinct attribute
- `resetDistinctAttribute` — `DELETE /indexes/books/settings/distinct-attribute`: Reset distinct attribute

## Verify

Run `bun test` inside `packages/apisguru-apis-meilisearch.com-1.0.0-openapi/`.
