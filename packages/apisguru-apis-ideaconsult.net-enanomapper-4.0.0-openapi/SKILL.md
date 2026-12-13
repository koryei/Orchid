---
name: apisguru-apis-ideaconsult-net-enanomapper-4-0-0-openapi
description: Call the eNanoMapper database API (version 4.0.0, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ideaconsult.net-enanomapper-4.0.0-openapi. Use when a task mentions eNanoMapper database or operations such as getInvestigationResults, searchByIdentifier, searchBySimilarity.
---

# eNanoMapper database

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the eNanoMapper database API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ideaconsult.net-enanomapper-4.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ideaconsult.net-enanomapper-4.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.ideaconsult.net/enanomapper`.
4. Authentication: none declared in the OpenAPI document.

## Operations (13)

- `getInvestigationResults` — `GET /enm/{db}/investigation`: Details of multiple studies
- `searchByIdentifier` — `GET /enm/{db}/query/compound/{term}/{representation}`: Exact chemical structure search
- `searchBySimilarity` — `GET /enm/{db}/query/similarity`: Exact similarity search
- `searchBySmarts` — `GET /enm/{db}/query/smarts`: Substructure search
- `getEndpointSummary` — `GET /enm/{db}/query/study`: Search endpoint summary
- `getSubstances` — `GET /enm/{db}/substance`: List substances
- `getSubstanceByUUID` — `GET /enm/{db}/substance/{uuid}`: Get a substance
- `getSubstanceComposition` — `GET /enm/{db}/substance/{uuid}/composition`: Substance composition
- `getSubstanceStructures` — `GET /enm/{db}/substance/{uuid}/structures`: Get substance composition as a dataset
- `getSubstanceStudy` — `GET /enm/{db}/substance/{uuid}/study`: get substance study
- `getSubstanceStudySummary` — `GET /enm/{db}/substance/{uuid}/studySummary`: Get study summary for the substance
- `solrqueryget` — `GET /select`: Apache Solr powered search
- `solrquerypost` — `POST /select`: Apache Solr powered search

## Verify

Run `bun test` inside `packages/apisguru-apis-ideaconsult.net-enanomapper-4.0.0-openapi/`.
