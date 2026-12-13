---
name: apisguru-apis-gsa-gov-0-1-swagger
description: Call the Discovery Market Research API (version 0.1, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-gsa.gov-0.1-swagger. Use when a task mentions Discovery Market Research or operations such as ListContractsGET, MetadataGET, ListNaicsGET.
---

# Discovery Market Research

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Discovery Market Research API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-gsa.gov-0.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-gsa.gov-0.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://discovery.gsa.gov`.
4. Authentication: none declared in the OpenAPI document.

## Operations (5)

- `ListContractsGET` — `GET /api/contracts/`: This endpoint returns contract history from FPDS for a specific vendor
- `MetadataGET` — `GET /api/metadata/`: This endpoint returns metadata for the most recent data loads of SAM and FPDS data
- `ListNaicsGET` — `GET /api/naics/`: This endpoint lists all of the NAICS codes that are relevant to the OASIS family of vehicles
- `GetVendorGET` — `GET /api/vendor/{duns}`: This endpoint returns a single vendor by their 9 digit DUNS number
- `ListVendorsGET` — `GET /api/vendors/`: This endpoint returns a list of vendors filtered by a NAICS code

## Verify

Run `bun test` inside `packages/apisguru-apis-gsa.gov-0.1-swagger/`.
