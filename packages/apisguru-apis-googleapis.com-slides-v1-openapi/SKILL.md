---
name: apisguru-apis-googleapis-com-slides-v1-openapi
description: Call the Google Slides API API (version v1, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-slides-v1-openapi. Use when a task mentions Google Slides API or operations such as slides.presentations.create, slides.presentations.get, slides.presentations.pages.get.
---

# Google Slides API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Slides API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-slides-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-slides-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://slides.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (5)

- `slides.presentations.create` — `POST /v1/presentations`: Creates a blank presentation using the title given in the request.
- `slides.presentations.get` — `GET /v1/presentations/{presentationId}`: Gets the latest version of the specified presentation.
- `slides.presentations.pages.get` — `GET /v1/presentations/{presentationId}/pages/{pageObjectId}`: Gets the latest version of the specified page in the presentation.
- `slides.presentations.pages.getThumbnail` — `GET /v1/presentations/{presentationId}/pages/{pageObjectId}/thumbnail`: Generates a thumbnail of the latest version of the specified page in the presentation and returns…
- `slides.presentations.batchUpdate` — `POST /v1/presentations/{presentationId}:batchUpdate`: Applies one or more updates to the presentation.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-slides-v1-openapi/`.
