---
name: apisguru-apis-weber-gesamtausgabe-de-1-0-0-swagger
description: Call the WeGA API API (version 1.0.0, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-weber-gesamtausgabe.de-1.0.0-swagger. Use when a task mentions WeGA API or operations such as GET /application/newID, GET /application/status, GET /code/findByElement/{element}.
---

# WeGA API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the WeGA API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-weber-gesamtausgabe.de-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-weber-gesamtausgabe.de-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://localhost:8080/exist/apps/WeGA-WebApp/api/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (10)

- `GET /application/newID`: Create a new WeGA ID
- `GET /application/status`: Get status information about the running WeGA-WebApp
- `GET /code/findByElement/{element}`: Finds code samples by XML element
- `GET /documents`: Lists all documents
- `GET /documents/findByAuthor/{authorID}`: Finds documents by author
- `GET /documents/findByDate`: Finds documents by date
- `GET /documents/findByMention/{docID}`: Finds documents by reference
- `GET /documents/{docID}`: Returns documents by ID
- `GET /facets/{facet}`: Returns facets
- `GET /search/entity`: Search for a WeGA entity

## Verify

Run `bun test` inside `packages/apisguru-apis-weber-gesamtausgabe.de-1.0.0-swagger/`.
