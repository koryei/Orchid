---
name: apisguru-apis-azure-com-search-searchindex-2019-05-06-prev-f92c4
description: Call the SearchIndexClient API (version 2019-05-06-Preview, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-search-searchindex-2019-05-06-preview-swagger. Use when a task mentions SearchIndexClient or operations such as DocumentsSearchGet, DocumentsGet, DocumentsCount.
---

# SearchIndexClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SearchIndexClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-search-searchindex-2019-05-06-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-search-searchindex-2019-05-06-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (9)

- `DocumentsSearchGet` — `GET /docs`: Searches for documents in the index.
- `DocumentsGet` — `GET /docs('{key}')`: Retrieves a document from the index.
- `DocumentsCount` — `GET /docs/$count`: Queries the number of documents in the index.
- `DocumentsAutocompleteGet` — `GET /docs/search.autocomplete`: Autocompletes incomplete query terms based on input text and matching terms in the index.
- `DocumentsIndex` — `POST /docs/search.index`: Sends a batch of document write actions to the index.
- `DocumentsAutocompletePost` — `POST /docs/search.post.autocomplete`: Autocompletes incomplete query terms based on input text and matching terms in the index.
- `DocumentsSearchPost` — `POST /docs/search.post.search`: Searches for documents in the index.
- `DocumentsSuggestPost` — `POST /docs/search.post.suggest`: Suggests documents in the index that match the given partial query text.
- `DocumentsSuggestGet` — `GET /docs/search.suggest`: Suggests documents in the index that match the given partial query text.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-search-searchindex-2019-05-06-preview-swagger/`.
