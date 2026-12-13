---
name: apisguru-apis-googleapis-com-firestore-v1-openapi
description: Call the Cloud Firestore API API (version v1, 30 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-firestore-v1-openapi. Use when a task mentions Cloud Firestore API or operations such as firestore.projects.databases.documents.batchGet, firestore.projects.databases.documents.batchWrite, firestore.projects.databases.documents.beginTransaction.
---

# Cloud Firestore API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Firestore API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-firestore-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-firestore-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://firestore.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 30 shown)

- `firestore.projects.databases.documents.batchGet` — `POST /v1/{database}/documents:batchGet`: Gets multiple documents.
- `firestore.projects.databases.documents.batchWrite` — `POST /v1/{database}/documents:batchWrite`: Applies a batch of write operations.
- `firestore.projects.databases.documents.beginTransaction` — `POST /v1/{database}/documents:beginTransaction`: Starts a new transaction.
- `firestore.projects.databases.documents.commit` — `POST /v1/{database}/documents:commit`: Commits a transaction, while optionally updating documents.
- `firestore.projects.databases.documents.listen` — `POST /v1/{database}/documents:listen`: Listens to changes.
- `firestore.projects.databases.documents.rollback` — `POST /v1/{database}/documents:rollback`: Rolls back a transaction.
- `firestore.projects.databases.documents.write` — `POST /v1/{database}/documents:write`: Streams batches of document updates and deletes, in order.
- `firestore.projects.locations.backups.get` — `GET /v1/{name}`: Gets information about a backup.
- `firestore.projects.locations.backups.delete` — `DELETE /v1/{name}`: Deletes a backup.
- `firestore.projects.databases.documents.patch` — `PATCH /v1/{name}`: Updates or inserts a document.
- `firestore.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `firestore.projects.databases.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `firestore.projects.databases.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `firestore.projects.databases.exportDocuments` — `POST /v1/{name}:exportDocuments`: Exports a copy of all or a subset of documents from Google Cloud Firestore to another storage…
- `firestore.projects.databases.importDocuments` — `POST /v1/{name}:importDocuments`: Imports documents into Google Cloud Firestore.
- `firestore.projects.databases.backupSchedules.list` — `GET /v1/{parent}/backupSchedules`: List backup schedules.
- `firestore.projects.databases.backupSchedules.create` — `POST /v1/{parent}/backupSchedules`: Creates a backup schedule on a database.
- `firestore.projects.locations.backups.list` — `GET /v1/{parent}/backups`: Lists all the backups.
- `firestore.projects.databases.list` — `GET /v1/{parent}/databases`: List all the databases in the project.
- `firestore.projects.databases.create` — `POST /v1/{parent}/databases`: Create a database.
- `firestore.projects.databases.restore` — `POST /v1/{parent}/databases:restore`: Creates a new database by restoring from an existing backup.
- `firestore.projects.databases.collectionGroups.fields.list` — `GET /v1/{parent}/fields`: Lists the field configuration and metadata for this database.
- `firestore.projects.databases.collectionGroups.indexes.list` — `GET /v1/{parent}/indexes`: Lists composite indexes.
- `firestore.projects.databases.collectionGroups.indexes.create` — `POST /v1/{parent}/indexes`: Creates a composite index.
- `firestore.projects.databases.documents.listDocuments` — `GET /v1/{parent}/{collectionId}`: Lists documents.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-firestore-v1-openapi/`.
