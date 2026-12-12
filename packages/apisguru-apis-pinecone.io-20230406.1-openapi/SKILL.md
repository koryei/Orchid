---
name: apisguru-apis-pinecone-io-20230406-1-openapi
description: Call the Pinecone API API (version 20230406.1, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-pinecone.io-20230406.1-openapi. Use when a task mentions Pinecone API or operations such as listcollections, createcollection, describecollection.
---

# Pinecone API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Pinecone API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-pinecone.io-20230406.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-pinecone.io-20230406.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://controller.{environment}.pinecone.io`.
4. Authentication: API key (`ApiKey`).

## Operations (15)

- `listcollections` — `GET /collections`: List collections
- `createcollection` — `POST /collections`: Create collection
- `describecollection` — `GET /collections/{collectionName}`: Describe collection
- `deletecollection` — `DELETE /collections/{collectionName}`: Delete Collection
- `listindexes` — `GET /databases`: List indexes
- `createindex` — `POST /databases`: Create index
- `describeindex` — `GET /databases/{indexName}`: Describe index
- `deleteindex` — `DELETE /databases/{indexName}`: Delete Index
- `configureindex` — `PATCH /databases/{indexName}`: Configure index
- `DescribeIndexStats` — `POST /describe_index_stats`: Describe Index Stats
- `Query` — `POST /query`: Query
- `Delete` — `POST /vectors/delete`: Delete
- `Fetch` — `POST /vectors/fetch`: Fetch
- `Update` — `POST /vectors/update`: Fetch
- `Upsert` — `POST /vectors/upsert`: Upsert

## Verify

Run `bun test` inside `packages/apisguru-apis-pinecone.io-20230406.1-openapi/`.
