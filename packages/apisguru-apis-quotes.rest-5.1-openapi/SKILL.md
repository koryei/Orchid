---
name: apisguru-apis-quotes-rest-5-1-openapi
description: Call the They Said So Quotes API API (version 5.1, 45 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-quotes.rest-5.1-openapi. Use when a task mentions They Said So Quotes API or operations such as GET /qod, PUT /qod, PATCH /qod.
---

# They Said So Quotes API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the They Said So Quotes API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-quotes.rest-5.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-quotes.rest-5.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://quotes.rest`.
4. Authentication: HTTP Bearer (`BearerAuth`).

## Operations (25 of 45 shown)

- `GET /qod`: Gets Quote of the Day (QOD).
- `PUT /qod`: Create a private Quote of the Day service.
- `PATCH /qod`: Update an existing private Quote of the Day definition.
- `GET /qod/categories`: Gets a list of Quote of the Day Categories.
- `GET /qod/languages`: Gets a list of supported languages for Quote of the Day.
- `GET /qshow`: Gets a details about a qshow.
- `PUT /qshow`: Create and add a new qshow to your private collection.
- `DELETE /qshow`: Delete a qshow.
- `PATCH /qshow`: Update an existing qshow.
- `GET /qshow/list`: Get the list of Qshows in They Said So platform.
- `GET /qshow/quotes`: Get the quotes in a given Qshow.
- `POST /qshow/quotes/add`: Add a quote to a given Qshow.
- `POST /qshow/quotes/remove`: Remove a quote to a given Qshow.
- `GET /quote`: Gets a Quote with a given id.
- `PUT /quote`: Add a new quote to your private collection.
- `POST /quote`: Add a new quote to your private collection.
- `DELETE /quote`: Delete a quote.
- `PATCH /quote`: Update a quote
- `GET /quote/authors/popular`: Gets a list of popular author names in the system.
- `GET /quote/authors/search`: Gets a list of author names in the system.
- `GET /quote/bookmark/toggle`: Toggle the user bookmark of the given Quote as a user of the API Key.
- `GET /quote/categories/popular`: Gets a list of popular Quote Categories.
- `GET /quote/categories/search`: Gets a list of Quote Categories matching the query string.
- `GET /quote/image`: Gets a Quote image for a given id.
- `PUT /quote/image`: Create a new quote image for a given quote.

## Verify

Run `bun test` inside `packages/apisguru-apis-quotes.rest-5.1-openapi/`.
