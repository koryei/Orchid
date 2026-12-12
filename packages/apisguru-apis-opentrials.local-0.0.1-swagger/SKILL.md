---
name: apisguru-apis-opentrials-local-0-0-1-swagger
description: Call the OpenTrials API API (version 0.0.1, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-opentrials.local-0.0.1-swagger. Use when a task mentions OpenTrials API or operations such as getCondition, listDocumentCategories, listDocuments.
---

# OpenTrials API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the OpenTrials API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-opentrials.local-0.0.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-opentrials.local-0.0.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//opentrials.local/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (17)

- `getCondition` — `GET /conditions/{id}`: Returns condition details
- `listDocumentCategories` — `GET /document_categories`: Returns document categories
- `listDocuments` — `GET /documents`: Returns documents
- `getDocument` — `GET /documents/{id}`: Returns details of a document
- `listFDAApplications` — `GET /fda_applications`: Returns FDA applications
- `getFDAApplication` — `GET /fda_applications/{id}`: Returns an FDA application details
- `getIntervention` — `GET /interventions/{id}`: Returns intervention details
- `getOrganisation` — `GET /organisations/{id}`: Returns organisation details
- `getPerson` — `GET /persons/{id}`: Returns person details
- `getPublication` — `GET /publications/{id}`: Returns publication details
- `searchTrials` — `GET /search`: Returns trials based on a search query.
- `autocomplete` — `GET /search/autocomplete/{in}`: Autocomplete search feature for supported database entities (location).
- `searchFDADocuments` — `GET /search/fda_documents`: Search the FDA documents
- `list` — `GET /sources`: Returns list of sources
- `getTrial` — `GET /trials/{id}`: Returns a trial's details and related entities (e.g.
- `getRecords` — `GET /trials/{id}/records`: Returns a trial's raw records from its sources
- `getRecord` — `GET /trials/{trialId}/records/{id}`: Returns a trial's raw record from its sources

## Verify

Run `bun test` inside `packages/apisguru-apis-opentrials.local-0.0.1-swagger/`.
