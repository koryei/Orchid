---
name: apisguru-apis-nsidc-org-1-0-0-openapi
description: Call the NSIDC Web Service Documentation Index API (version 1.0.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nsidc.org-1.0.0-openapi. Use when a task mentions NSIDC Web Service Documentation Index or operations such as facets, open search, opensearch description.
---

# NSIDC Web Service Documentation Index

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NSIDC Web Service Documentation Index API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nsidc.org-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nsidc.org-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://nsidc.org/api/dataset/2`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `facets` — `GET /Facets`: View the facet information corresponding to a search
- `open search` — `GET /OpenSearch`: Search documents using the OpenSearch 1.1 Specification
- `opensearch description` — `GET /OpenSearchDescription`: Describes the web interface of NSIDC's data search engine
- `id` — `GET /suggest`: Suggest search terms based on a partial query

## Verify

Run `bun test` inside `packages/apisguru-apis-nsidc.org-1.0.0-openapi/`.
