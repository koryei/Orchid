---
name: apisguru-apis-googleapis-com-firestore-v1beta1-openapi
description: Call the Cloud Firestore API API (version v1beta1, 20 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-firestore-v1beta1-openapi. Use when a task mentions Cloud Firestore API or operations such as firestore.projects.databases.documents.batchGet, firestore.projects.databases.documents.batchWrite, firestore.projects.databases.documents.beginTransaction.
---

# Cloud Firestore API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Firestore API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-firestore-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-firestore-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://firestore.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (20)

- `firestore.projects.databases.documents.batchGet` — `POST /v1beta1/{database}/documents:batchGet`: Gets multiple documents.
- `firestore.projects.databases.documents.batchWrite` — `POST /v1beta1/{database}/documents:batchWrite`: Applies a batch of write operations.
- `firestore.projects.databases.documents.beginTransaction` — `POST /v1beta1/{database}/documents:beginTransaction`: Starts a new transaction.
- `firestore.projects.databases.documents.commit` — `POST /v1beta1/{database}/documents:commit`: Commits a transaction, while optionally updating documents.
- `firestore.projects.databases.documents.listen` — `POST /v1beta1/{database}/documents:listen`: Listens to changes.
- `firestore.projects.databases.documents.rollback` — `POST /v1beta1/{database}/documents:rollback`: Rolls back a transaction.
- `firestore.projects.databases.documents.write` — `POST /v1beta1/{database}/documents:write`: Streams batches of document updates and deletes, in order.
- `firestore.projects.databases.indexes.get` — `GET /v1beta1/{name}`: Gets an index.
- `firestore.projects.databases.indexes.delete` — `DELETE /v1beta1/{name}`: Deletes an index.
- `firestore.projects.databases.documents.patch` — `PATCH /v1beta1/{name}`: Updates or inserts a document.
- `firestore.projects.databases.exportDocuments` — `POST /v1beta1/{name}:exportDocuments`: Exports a copy of all or a subset of documents from Google Cloud Firestore to another storage…
- `firestore.projects.databases.importDocuments` — `POST /v1beta1/{name}:importDocuments`: Imports documents into Google Cloud Firestore.
- `firestore.projects.databases.indexes.list` — `GET /v1beta1/{parent}/indexes`: Lists the indexes that match the specified filters.
- `firestore.projects.databases.indexes.create` — `POST /v1beta1/{parent}/indexes`: Creates the specified index.
- `firestore.projects.databases.documents.listDocuments` — `GET /v1beta1/{parent}/{collectionId}`: Lists documents.
- `firestore.projects.databases.documents.createDocument` — `POST /v1beta1/{parent}/{collectionId}`: Creates a new document.
- `firestore.projects.databases.documents.listCollectionIds` — `POST /v1beta1/{parent}:listCollectionIds`: Lists all the collection IDs underneath a document.
- `firestore.projects.databases.documents.partitionQuery` — `POST /v1beta1/{parent}:partitionQuery`: Partitions a query by returning partition cursors that can be used to run the query in parallel.
- `firestore.projects.databases.documents.runAggregationQuery` — `POST /v1beta1/{parent}:runAggregationQuery`: Runs an aggregation query.
- `firestore.projects.databases.documents.runQuery` — `POST /v1beta1/{parent}:runQuery`: Runs a query.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-firestore-v1beta1-openapi/`.
