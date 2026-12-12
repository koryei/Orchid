---
name: apisguru-apis-bclaws-ca-bclaws-1-0-0-openapi
description: Call the BC Laws API (version 1.0.0, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-bclaws.ca-bclaws-1.0.0-openapi. Use when a task mentions BC Laws or operations such as GET /content/{aspectId}, GET /content/{aspectId}/{civixDocumentId}, GET /document/id/{aspectId}/{civixIndexId}/{civixDocumentId}.
---

# BC Laws

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BC Laws API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-bclaws.ca-bclaws-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-bclaws.ca-bclaws-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://www.bclaws.ca/civix`.
4. Authentication: none declared in the OpenAPI document.

## Operations (7)

- `GET /content/{aspectId}`: Describes the documents and directories available within a specific 'aspect' (content group) of…
- `GET /content/{aspectId}/{civixDocumentId}`: Lists the metadata available for the specified index or directory from the BCLaws legislative…
- `GET /document/id/{aspectId}/{civixIndexId}/{civixDocumentId}`: Retrieves a specific document from the BCLaws legislative repository (HTML format)
- `GET /document/id/{aspectId}/{civixIndexId}/{civixDocumentId}/search/{searchString}`: Retrieves a specific document from the BCLaws legislative repository with search text highlighted…
- `GET /document/id/{aspectId}/{civixIndexId}/{civixDocumentId}/xml`: Retrieves a specific document from the BCLaws legislative repository (XML format)
- `GET /document/id/{aspectId}/{civixIndexId}/{civixDocumentId}/xml/search/{searchString}`: Retrieves a specific document from the BCLaws legislative repository with search text highlighted…
- `GET /search/{aspectId}/fullsearch`: A listing of metadata available for the specified aspect and search term from the BCLaws…

## Verify

Run `bun test` inside `packages/apisguru-apis-bclaws.ca-bclaws-1.0.0-openapi/`.
