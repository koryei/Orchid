---
name: apisguru-apis-semantria-com-4-0-swagger
description: Call the Semantria API (version 4.0, 41 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-semantria.com-4.0-swagger. Use when a task mentions Semantria or operations such as getBlacklist, updateBlacklist, addBlacklist.
---

# Semantria

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Semantria API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-semantria.com-4.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-semantria.com-4.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.semantria.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 41 shown)

- `getBlacklist` — `GET /blacklist.{content_type}`: Retrieve blacklisted items
- `updateBlacklist` — `PUT /blacklist.{content_type}`: Update items in blacklist
- `addBlacklist` — `POST /blacklist.{content_type}`: Add items to blacklist
- `deleteBlacklistItems` — `DELETE /blacklist.{content_type}`: Remove items from blacklist
- `getCategories` — `GET /categories.{content_type}`: Retrieve user categories
- `updateCategories` — `PUT /categories.{content_type}`: Updates user categories
- `addCategories` — `POST /categories.{content_type}`: Add user categories
- `deleteCategories` — `DELETE /categories.{content_type}`: Remove user categories
- `queueCollection` — `POST /collection.{content_type}`: Queue collection for analysis
- `retrieveProcessedCollections` — `GET /collection/processed.{content_type}`: Retrieve collections analysis
- `receiveCollectionAnalyticData` — `GET /collection/{collection_id}.{content_type}`: Retrieve collection analysis or its status in queue
- `cancelCollection` — `DELETE /collection/{collection_id}.{content_type}`: Cancel collection analysis
- `getConfigurations` — `GET /configurations.{content_type}`: Retrieve user configurations
- `updateConfigurations` — `PUT /configurations.{content_type}`: Update user configurations
- `addConfigurations` — `POST /configurations.{content_type}`: Create user configurations
- `deleteConfigurations` — `DELETE /configurations.{content_type}`: Remove user configurations
- `queueDocument` — `POST /document.{content_type}`: Queue document for analysis
- `queueBatchOfDocuments` — `POST /document/batch.{content_type}`: Queue batch of documents for analysis
- `retrieveProcessedDocuments` — `GET /document/processed.{content_type}`: Retrieve documents analysis
- `receiveDocumentAnalyticData` — `GET /document/{document_id}.{content_type}`: Retrieve document analysis or its status in queue
- `cancelDocument` — `DELETE /document/{document_id}.{content_type}`: Cancel document analysis
- `getEntities` — `GET /entities.{content_type}`: Retrieve user entities
- `updateEntities` — `PUT /entities.{content_type}`: Update user entities
- `addEntities` — `POST /entities.{content_type}`: Add user entities
- `deleteEntities` — `DELETE /entities.{content_type}`: Remove user entities

## Verify

Run `bun test` inside `packages/apisguru-apis-semantria.com-4.0-swagger/`.
