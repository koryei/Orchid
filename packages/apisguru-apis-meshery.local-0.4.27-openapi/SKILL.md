---
name: apisguru-apis-meshery-local-0-4-27-openapi
description: Call the Meshery API. API (version 0.4.27, 75 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-meshery.local-0.4.27-openapi. Use when a task mentions Meshery API. or operations such as idGetApplicationFileRequest, idPostApplicationFileRequest, idPostDeployApplicationFile.
---

# Meshery API.

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Meshery API. API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-meshery.local-0.4.27-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-meshery.local-0.4.27-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://meshery.local`.
4. Authentication: API key (`token`).

## Operations (25 of 75 shown)

- `idGetApplicationFileRequest` — `GET /api/application/`: Handle GET request for Application Files
- `idPostApplicationFileRequest` — `POST /api/application/`: Handle POST request for Application Files
- `idPostDeployApplicationFile` — `POST /api/application/deploy`: Handle POST request for Application File Deploy
- `idDeleteApplicationFile` — `DELETE /api/application/deploy`: Handle DELETE request for Application File Deploy
- `idGetMesheryApplication` — `GET /api/application/{id}`: Handle GET request for Meshery Application with the given id
- `idDeleteMesheryApplicationFile` — `DELETE /api/application/{id}`: Handle Delete for a Meshery Application File
- `idGetFilterFile` — `GET /api/filter`: Handle GET request for all filters
- `idPostFilterFile` — `POST /api/filter`: Handle POST requests for Meshery Filters
- `idGetFilterFiles` — `GET /api/filter/file/{id}`: Handle GET request for filter file with given id
- `idGetMesheryFilter` — `GET /api/filter/{id}`: Handle GET request for a Meshery Filter
- `idDeleteMesheryFilter` — `DELETE /api/filter/{id}`: Handle Delete for a Meshery Filter
- `idGETOAMMesheryPattern` — `GET /api/oam/{type}`: Handles the get requests for the OAM objects
- `idPOSTOAMMesheryPattern` — `POST /api/oam/{type}`: Handles registering OMA objects
- `idGetPatternFiles` — `GET /api/pattern`: Handle GET request for patterns
- `idPostPatternFile` — `POST /api/pattern`: Handle POST requests for patterns
- `idPostDeployPattern` — `POST /api/pattern/deploy`: Handle POST request for Pattern Deploy
- `idDeleteDeployPattern` — `DELETE /api/pattern/deploy`: Handle DELETE request for Pattern Deploy
- `idGetMesheryPattern` — `GET /api/pattern/{id}`: Handle GET for a Meshery Pattern
- `idDeleteMesheryPattern` — `DELETE /api/pattern/{id}`: Handle Delete for a Meshery Pattern
- `idRunPerfTest` — `GET /api/perf/profile`: Handle GET request to run a test
- `idGetAllPerfResults` — `GET /api/perf/profile/result`: Handles GET requests for perf results
- `idGetSinglePerfResult` — `GET /api/perf/profile/result/{id}`: Handles GET requests for perf result
- `idChoiceProvider` — `GET /api/provider`: Handle GET request for the choice of provider
- `idGetProviderCapabilities` — `GET /api/provider/capabilities`: Handle GET requests for Provider
- `idReactComponents` — `GET /api/provider/extension`: Handle GET request for React Components

## Verify

Run `bun test` inside `packages/apisguru-apis-meshery.local-0.4.27-openapi/`.
