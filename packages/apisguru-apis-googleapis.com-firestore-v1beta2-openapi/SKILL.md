---
name: apisguru-apis-googleapis-com-firestore-v1beta2-openapi
description: Call the Cloud Firestore API API (version v1beta2, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-firestore-v1beta2-openapi. Use when a task mentions Cloud Firestore API or operations such as firestore.projects.databases.collectionGroups.indexes.get, firestore.projects.databases.collectionGroups.indexes.delete, firestore.projects.databases.collectionGroups.fields.patch.
---

# Cloud Firestore API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Firestore API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-firestore-v1beta2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-firestore-v1beta2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://firestore.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (8)

- `firestore.projects.databases.collectionGroups.indexes.get` — `GET /v1beta2/{name}`: Gets a composite index.
- `firestore.projects.databases.collectionGroups.indexes.delete` — `DELETE /v1beta2/{name}`: Deletes a composite index.
- `firestore.projects.databases.collectionGroups.fields.patch` — `PATCH /v1beta2/{name}`: Updates a field configuration.
- `firestore.projects.databases.exportDocuments` — `POST /v1beta2/{name}:exportDocuments`: Exports a copy of all or a subset of documents from Google Cloud Firestore to another storage…
- `firestore.projects.databases.importDocuments` — `POST /v1beta2/{name}:importDocuments`: Imports documents into Google Cloud Firestore.
- `firestore.projects.databases.collectionGroups.fields.list` — `GET /v1beta2/{parent}/fields`: Lists the field configuration and metadata for this database.
- `firestore.projects.databases.collectionGroups.indexes.list` — `GET /v1beta2/{parent}/indexes`: Lists composite indexes.
- `firestore.projects.databases.collectionGroups.indexes.create` — `POST /v1beta2/{parent}/indexes`: Creates a composite index.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-firestore-v1beta2-openapi/`.
