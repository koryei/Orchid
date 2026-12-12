---
name: apisguru-apis-ntropy-network-1-0-0-openapi
description: Call the Ntropy Transaction API v1 API (version 1.0.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ntropy.network-1.0.0-openapi. Use when a task mentions Ntropy Transaction API v1 or operations such as getABatchOfBusinessTransactionClassificationResults, getABatchOfConsumerTransactionClassificationResults.
---

# Ntropy Transaction API v1

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Ntropy Transaction API v1 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ntropy.network-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ntropy.network-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.ntropy.network`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `getABatchOfBusinessTransactionClassificationResults` — `GET /classifier/business/batch/{id}`: Get a batch of business transaction classification results.
- `getABatchOfConsumerTransactionClassificationResults` — `GET /classifier/consumer/batch/{id}`: Get a batch of consumer transaction classification results.

## Verify

Run `bun test` inside `packages/apisguru-apis-ntropy.network-1.0.0-openapi/`.
