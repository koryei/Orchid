---
name: apisguru-apis-apispot-io-whois-2-0-openapi
description: Call the Bulk WHOIS API API (version 2.0, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apispot.io-whois-2.0-openapi. Use when a task mentions Bulk WHOIS API or operations such as getBatches, createBatch, getBatch.
---

# Bulk WHOIS API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Bulk WHOIS API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apispot.io-whois-2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apispot.io-whois-2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apispot.io/api/v2`.
4. Authentication: API key (`ApiKeyAuth`).

## Operations (8)

- `getBatches` — `GET /batch`: Get your batches
- `createBatch` — `POST /batch`: Create batch.
- `getBatch` — `GET /batch/{id}`: Get batch
- `deleteBatch` — `DELETE /batch/{id}`: Delete batch
- `queryDb` — `GET /db`: Query domain database
- `checkDomain` — `GET /domains/{domain}/check`: Check domain availability
- `domainRank` — `GET /domains/{domain}/rank`: Check domain rank (authority).
- `whois` — `GET /domains/{domain}/whois`: WHOIS query for a domain

## Verify

Run `bun test` inside `packages/apisguru-apis-apispot.io-whois-2.0-openapi/`.
