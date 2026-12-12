---
name: apisguru-apis-vtex-local-masterdata-api-1-0-openapi
description: Call the MasterData API - v1 API (version 1.0, 20 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-masterdata-api--1.0-openapi. Use when a task mentions MasterData API - v1 or operations such as Listdataentities, Getdataentitystructure, Createorupdateentiredocument.
---

# MasterData API - v1

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MasterData API - v1 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-masterdata-api--1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-masterdata-api--1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`appKey`), API key (`appToken`).

## Operations (20)

- `Listdataentities` — `GET /api/dataentities`: List data entities
- `Getdataentitystructure` — `GET /api/dataentities/{acronym}`: Get data entity structure
- `Createorupdateentiredocument` — `PUT /api/dataentities/{acronym}/documents`: Create or update entire document
- `Createnewdocument` — `POST /api/dataentities/{acronym}/documents`: Create new document
- `Createorupdatepartialdocument` — `PATCH /api/dataentities/{acronym}/documents`: Create or update partial document
- `Getdocument` — `GET /api/dataentities/{acronym}/documents/{id}`: Get document
- `Updateentiredocument` — `PUT /api/dataentities/{acronym}/documents/{id}`: Update entire document
- `Deletedocument` — `DELETE /api/dataentities/{acronym}/documents/{id}`: Delete document
- `Updatepartialdocument` — `PATCH /api/dataentities/{acronym}/documents/{id}`: Update partial document
- `ValidateDocumentbyClusters` — `POST /api/dataentities/{acronym}/documents/{id}/clusters`: Validate Document by Clusters
- `Putscores` — `PUT /api/dataentities/{acronym}/documents/{id}/score`: Put scores
- `Putscorebyfield` — `PUT /api/dataentities/{acronym}/documents/{id}/score/{field-name}`: Put score by field
- `Deletescorebyfield` — `DELETE /api/dataentities/{acronym}/documents/{id}/score/{field-name}`: Delete score by field
- `Listversions` — `GET /api/dataentities/{acronym}/documents/{id}/versions`: List versions
- `Getversion` — `GET /api/dataentities/{acronym}/documents/{id}/versions/{versionId}`: Get version
- `Putversion` — `PUT /api/dataentities/{acronym}/documents/{id}/versions/{versionId}`: Put version
- `Saveattachment` — `POST /api/dataentities/{acronym}/documents/{id}/{field}/attachments`: Save attachment
- `Retrieveattachment` — `GET /api/dataentities/{acronym}/documents/{id}/{field}/attachments/{file-name}`: Retrieve attachment
- `Scrolldocuments` — `GET /api/dataentities/{acronym}/scroll`: Scroll documents
- `Searchdocuments` — `GET /api/dataentities/{acronym}/search`: Search documents

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-masterdata-api--1.0-openapi/`.
