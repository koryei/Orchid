---
name: apisguru-apis-vtex-local-master-data-api-1-0-openapi
description: Call the Master Data API - v2 API (version 1.0, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-master-data-api--1.0-openapi. Use when a task mentions Master Data API - v2 or operations such as CreateNewCustomerAddress, DeleteCustomerAddress, UpdateCustomerAddress.
---

# Master Data API - v2

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Master Data API - v2 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-master-data-api--1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-master-data-api--1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`appKey`), API key (`appToken`).

## Operations (25 of 26 shown)

- `CreateNewCustomerAddress` — `POST /api/dataentities/Address/documents`: Create new customer address
- `DeleteCustomerAddress` — `DELETE /api/dataentities/Address/documents/{id}`: Delete customer address
- `UpdateCustomerAddress` — `PATCH /api/dataentities/Address/documents/{id}`: Update customer address
- `CreateNewCustomerProfilev2` — `POST /api/dataentities/Client/documents`: Create new customer profile
- `DeleteCustomerProfile` — `DELETE /api/dataentities/Client/documents/{id}`: Delete customer profile
- `UpdateCustomerProfile` — `PATCH /api/dataentities/Client/documents/{id}`: Update customer profile
- `Createnewdocument` — `POST /api/dataentities/{dataEntityName}/documents`: Create new document
- `Createorupdatepartialdocument` — `PATCH /api/dataentities/{dataEntityName}/documents`: Create partial document
- `Getdocument` — `GET /api/dataentities/{dataEntityName}/documents/{id}`: Get document
- `Updateentiredocument` — `PUT /api/dataentities/{dataEntityName}/documents/{id}`: Update entire document
- `Deletedocument` — `DELETE /api/dataentities/{dataEntityName}/documents/{id}`: Delete document
- `Updatepartialdocument` — `PATCH /api/dataentities/{dataEntityName}/documents/{id}`: Update partial document
- `Validatedocumentbyclusters` — `POST /api/dataentities/{dataEntityName}/documents/{id}/clusters`: Validate document by clusters
- `Listversions` — `GET /api/dataentities/{dataEntityName}/documents/{id}/versions`: List versions
- `Getversion` — `GET /api/dataentities/{dataEntityName}/documents/{id}/versions/{versionId}`: Get version
- `Putversion` — `PUT /api/dataentities/{dataEntityName}/documents/{id}/versions/{versionId}`: Put version
- `Getindices` — `GET /api/dataentities/{dataEntityName}/indices`: Get indices
- `Putindices` — `PUT /api/dataentities/{dataEntityName}/indices`: Put indices
- `Getindexbyname` — `GET /api/dataentities/{dataEntityName}/indices/{index_name}`: Get index by name
- `Deleteindexbyname` — `DELETE /api/dataentities/{dataEntityName}/indices/{index_name}`: Delete index by name
- `Getschemas` — `GET /api/dataentities/{dataEntityName}/schemas`: Get schemas
- `Getschemabyname` — `GET /api/dataentities/{dataEntityName}/schemas/{schemaName}`: Get schema by name
- `Saveschemabyname` — `PUT /api/dataentities/{dataEntityName}/schemas/{schemaName}`: Save schema by name
- `Deleteschemabyname` — `DELETE /api/dataentities/{dataEntityName}/schemas/{schemaName}`: Delete schema by name
- `Scrolldocuments` — `GET /api/dataentities/{dataEntityName}/scroll`: Scroll documents

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-master-data-api--1.0-openapi/`.
