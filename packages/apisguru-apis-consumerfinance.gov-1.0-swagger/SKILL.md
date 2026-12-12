---
name: apisguru-apis-consumerfinance-gov-1-0-swagger
description: Call the The Consumer Financial Protection Bureau API (version 1.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-consumerfinance.gov-1.0-swagger. Use when a task mentions The Consumer Financial Protection Bureau or operations such as getDatasets, getDatasetHmda, getConceptHmda.
---

# The Consumer Financial Protection Bureau

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the The Consumer Financial Protection Bureau API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-consumerfinance.gov-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-consumerfinance.gov-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.consumerfinance.gov:443`.
4. Authentication: none declared in the OpenAPI document.

## Operations (6)

- `getDatasets` — `GET /data`: Get a list of all datasets.
- `getDatasetHmda` — `GET /data/hmda`: Get metadata for this dataset.
- `getConceptHmda` — `GET /data/hmda/concept/{concept}`: Get information about a particular concept in this dataset.
- `querySliceHmda` — `GET /data/hmda/slice/{slice}`: Query a slice in this dataset.
- `getSliceMetadataHmda` — `GET /data/hmda/slice/{slice}/metadata`: Get the metadata for a slice in this dataset.
- `getDataset` — `GET /data/{dataset}`: Get metadata about a dataset.

## Verify

Run `bun test` inside `packages/apisguru-apis-consumerfinance.gov-1.0-swagger/`.
