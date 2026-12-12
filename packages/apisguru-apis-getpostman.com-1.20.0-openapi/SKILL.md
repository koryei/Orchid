---
name: apisguru-apis-getpostman-com-1-20-0-openapi
description: Call the Postman API API (version 1.20.0, 57 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-getpostman.com-1.20.0-openapi. Use when a task mentions Postman API or operations such as getAllApIs, createApi, singleApi.
---

# Postman API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Postman API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-getpostman.com-1.20.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-getpostman.com-1.20.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.getpostman.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 57 shown)

- `getAllApIs` — `GET /apis`: Get all APIs
- `createApi` — `POST /apis`: Create API
- `singleApi` — `GET /apis/{apiId}`: Single API
- `updateAnApi` — `PUT /apis/{apiId}`: Update an API
- `deleteAnApi` — `DELETE /apis/{apiId}`: Delete an API
- `getAllApiVersions` — `GET /apis/{apiId}/versions`: Get All API Versions
- `createApiVersion` — `POST /apis/{apiId}/versions`: Create API Version
- `getAnApiVersion` — `GET /apis/{apiId}/versions/{apiVersionId}`: Get an API Version
- `updateAnApiVersion` — `PUT /apis/{apiId}/versions/{apiVersionId}`: Update an API Version
- `deleteAnApiVersion` — `DELETE /apis/{apiId}/versions/{apiVersionId}`: Delete an API Version
- `getContractTestRelations` — `GET /apis/{apiId}/versions/{apiVersionId}/contracttest`: Get contract test relations
- `getDocumentationRelations` — `GET /apis/{apiId}/versions/{apiVersionId}/documentation`: Get documentation relations
- `getEnvironmentRelations` — `GET /apis/{apiId}/versions/{apiVersionId}/environment`: Get environment relations
- `getIntegrationTestRelations` — `GET /apis/{apiId}/versions/{apiVersionId}/integrationtest`: Get integration test relations
- `getMonitorRelations` — `GET /apis/{apiId}/versions/{apiVersionId}/monitor`: Get monitor relations
- `getLinkedRelations` — `GET /apis/{apiId}/versions/{apiVersionId}/relations`: Get linked relations
- `createRelations` — `POST /apis/{apiId}/versions/{apiVersionId}/relations`: Create relations
- `createSchema` — `POST /apis/{apiId}/versions/{apiVersionId}/schemas`: Create Schema
- `getSchema` — `GET /apis/{apiId}/versions/{apiVersionId}/schemas/{schemaId}`: Get Schema
- `updateSchema` — `PUT /apis/{apiId}/versions/{apiVersionId}/schemas/{schemaId}`: Update Schema
- `createCollectionFromSchema` — `POST /apis/{apiId}/versions/{apiVersionId}/schemas/{schemaId}/collections`: Create collection from schema
- `getTestSuiteRelations` — `GET /apis/{apiId}/versions/{apiVersionId}/testsuite`: Get test suite relations
- `syncRelationsWithSchema` — `PUT /apis/{apiId}/versions/{apiVersionId}/{entityType}/{entityId}/syncWithSchema`: Sync relations with schema
- `allCollections` — `GET /collections`: All Collections
- `createCollection` — `POST /collections`: Create Collection

## Verify

Run `bun test` inside `packages/apisguru-apis-getpostman.com-1.20.0-openapi/`.
