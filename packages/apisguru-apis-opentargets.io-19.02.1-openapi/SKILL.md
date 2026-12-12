---
name: apisguru-apis-opentargets-io-19-02-1-openapi
description: Call the Open Targets Platform REST API API (version 19.02.1, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-opentargets.io-19.02.1-openapi. Use when a task mentions Open Targets Platform REST API or operations such as getApiDocs, getApiSwaggerUI, getAutocomplete.
---

# Open Targets Platform REST API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Open Targets Platform REST API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-opentargets.io-19.02.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-opentargets.io-19.02.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//platform-api.opentargets.io/v3`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 31 shown)

- `getApiDocs` — `GET /platform/docs`: Browse API documentation
- `getApiSwaggerUI` — `GET /platform/docs/swagger-ui`: Browse interactive API documentation
- `getAutocomplete` — `GET /platform/private/autocomplete`: Get autocomplete objects.
- `postBestHitSearch` — `POST /platform/private/besthitsearch`: Find the best hit
- `postDiseaseById` — `POST /platform/private/disease`: Find information about a list of diseases
- `getDiseaseById` — `GET /platform/private/disease/{disease}`: Find information about a disease
- `getDrugByID` — `GET /platform/private/drug/{DRUG_ID}`: Get drug by ID
- `getECObyID` — `GET /platform/private/eco/{ECO_ID}`: Get evidence code by ID
- `postEnrichmentTarget` — `POST /platform/private/enrichment/targets`: Enrichment analysis
- `getQuickSearch` — `GET /platform/private/quicksearch`: Search most relevant results
- `postRelation` — `POST /platform/private/relation`: Find related entities
- `getRelationByEFOID` — `GET /platform/private/relation/disease/{disease}`: Find related entities by disease
- `getRelationByENSGID` — `GET /platform/private/relation/target/{target}`: Find related entities by target
- `postTargetByENSGID` — `POST /platform/private/target`: Find information about a list of targets
- `getTargetExpressionByENSGID` — `GET /platform/private/target/expression`: Query expression levels
- `postTargetExpressionByENSGID` — `POST /platform/private/target/expression`: Batch query expression levels
- `getTargetByENSGID` — `GET /platform/private/target/{target}`: Find information about a target
- `getAssociationById` — `GET /platform/public/association`: Get association by id
- `getAssociationFilter` — `GET /platform/public/association/filter`: Filter available associations
- `postAssociationFilter` — `POST /platform/public/association/filter`: Batch query available associations
- `getEvidenceById` — `GET /platform/public/evidence`: Get evidence by ID
- `postEvidenceById` — `POST /platform/public/evidence`: Get evidence for a list of IDs
- `getEvidenceFilter` — `GET /platform/public/evidence/filter`: Filter available evidence
- `postEvidenceFilter` — `POST /platform/public/evidence/filter`: Batch filter available evidence
- `getSearch` — `GET /platform/public/search`: Search for a disease or a target

## Verify

Run `bun test` inside `packages/apisguru-apis-opentargets.io-19.02.1-openapi/`.
