---
name: apisguru-apis-parliament-uk-erskine-may-v1-openapi
description: Call the Erskine May API API (version v1, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-parliament.uk-erskine-may-v1-openapi. Use when a task mentions Erskine May API or operations such as GET /api/Chapter/{chapterNumber}, GET /api/IndexTerm/browse, GET /api/IndexTerm/{indexTermId}.
---

# Erskine May API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Erskine May API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-parliament.uk-erskine-may-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-parliament.uk-erskine-may-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: none declared in the OpenAPI document.

## Operations (11)

- `GET /api/Chapter/{chapterNumber}`: Returns a single chapter overview by chapter number.
- `GET /api/IndexTerm/browse`: Returns a list of index terms by start letter.
- `GET /api/IndexTerm/{indexTermId}`: Returns an index term by id.
- `GET /api/Part`: Returns a list of all parts.
- `GET /api/Part/{partNumber}`: Returns a part by part number.
- `GET /api/Search/IndexTermSearchResults/{searchTerm}`: Returns a list of index terms which contain the search term.
- `GET /api/Search/Paragraph/{reference}`: Returns a section overview by reference.
- `GET /api/Search/ParagraphSearchResults/{searchTerm}`: Returns a list of paragraphs which contain the search term.
- `GET /api/Search/SectionSearchResults/{searchTerm}`: Returns a list of sections which contain the search term.
- `GET /api/Section/{sectionId}`: Returns a section by section id.
- `GET /api/Section/{sectionId},{step}`: Returns a section overview by section id and step.

## Verify

Run `bun test` inside `packages/apisguru-apis-parliament.uk-erskine-may-v1-openapi/`.
