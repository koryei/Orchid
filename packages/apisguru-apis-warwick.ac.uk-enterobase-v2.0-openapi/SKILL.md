---
name: apisguru-apis-warwick-ac-uk-enterobase-v2-0-openapi
description: Call the Enterobase-API API (version v2.0, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-warwick.ac.uk-enterobase-v2.0-openapi. Use when a task mentions Enterobase-API or operations such as GET /api/v2.0, GET /api/v2.0/login, GET /api/v2.0/lookup.
---

# Enterobase-API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Enterobase-API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-warwick.ac.uk-enterobase-v2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-warwick.ac.uk-enterobase-v2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: HTTP Basic (`apikey`).

## Operations (25 of 26 shown)

- `GET /api/v2.0`: Top level information about EnteroBase databases
- `GET /api/v2.0/login`: Login endpoint, refresh your API token
- `GET /api/v2.0/lookup`: Generic endpoint for lookup list of barcodes
- `GET /api/v2.0/lookup/{barcode}`: Generic endpoint for lookup of barcodes
- `POST /api/v2.0/lookup/{barcode}`: Generic endpoint for lookup of barcodes
- `GET /api/v2.0/{database}/assemblies`: Genome assemblies
- `GET /api/v2.0/{database}/assemblies/{barcode}`: Genome assemblies
- `PUT /api/v2.0/{database}/assemblies/{barcode}`: Genome assemblies
- `POST /api/v2.0/{database}/assemblies/{barcode}`: Genome assemblies
- `GET /api/v2.0/{database}/schemes`: Genotyping schemes
- `GET /api/v2.0/{database}/schemes/{barcode}`: Genotyping schemes
- `PUT /api/v2.0/{database}/schemes/{barcode}`: Genotyping schemes
- `POST /api/v2.0/{database}/schemes/{barcode}`: Genotyping schemes
- `GET /api/v2.0/{database}/straindata`: Strain data
- `GET /api/v2.0/{database}/strains`: Strain metadata
- `GET /api/v2.0/{database}/strains/{barcode}`: Strain metadata
- `PUT /api/v2.0/{database}/strains/{barcode}`: Strain metadata
- `POST /api/v2.0/{database}/strains/{barcode}`: Strain metadata
- `GET /api/v2.0/{database}/strainsversion`: Strain previous metadata
- `GET /api/v2.0/{database}/traces`: Traces (sequence-reads) metadata
- `GET /api/v2.0/{database}/traces/{barcode}`: Traces (sequence-reads) metadata
- `PUT /api/v2.0/{database}/traces/{barcode}`: Traces (sequence-reads) metadata
- `POST /api/v2.0/{database}/traces/{barcode}`: Traces (sequence-reads) metadata
- `GET /api/v2.0/{database}/{scheme}/alleles`: Alleles data
- `GET /api/v2.0/{database}/{scheme}/loci`: Loci

## Verify

Run `bun test` inside `packages/apisguru-apis-warwick.ac.uk-enterobase-v2.0-openapi/`.
