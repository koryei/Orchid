---
name: apisguru-apis-readme-io-2-0-0-openapi
description: Call the API Endpoints API (version 2.0.0, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-readme.io-2.0.0-openapi. Use when a task mentions API Endpoints or operations such as getProject, getAPISpecification, uploadAPISpecification.
---

# API Endpoints

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the API Endpoints API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-readme.io-2.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-readme.io-2.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://dash.readme.io/api/v1`.
4. Authentication: HTTP Basic (`apiKey`).

## Operations (25 of 31 shown)

- `getProject` — `GET /`: Get metadata about the current project
- `getAPISpecification` — `GET /api-specification`: Get API specification metadata
- `uploadAPISpecification` — `POST /api-specification`: Upload an API specification to ReadMe.
- `updateAPISpecification` — `PUT /api-specification/{id}`: Update an API specification in ReadMe
- `deleteAPISpecification` — `DELETE /api-specification/{id}`: Delete an API specification in ReadMe
- `getCategory` — `GET /categories/{slug}`: Get category
- `getCategoryDocs` — `GET /categories/{slug}/docs`: Get docs for category
- `getChangelogs` — `GET /changelogs`: Get changelogs
- `createChangelog` — `POST /changelogs`: Create changelog
- `getChangelog` — `GET /changelogs/{slug}`: Get changelog
- `updateChangelog` — `PUT /changelogs/{slug}`: Update changelog
- `deleteChangelog` — `DELETE /changelogs/{slug}`: Delete changelog
- `getCustomPages` — `GET /custompages`: Get custom pages
- `createCustomPage` — `POST /custompages`: Create custom page
- `getCustomPage` — `GET /custompages/{slug}`: Get custom page
- `updateCustomPage` — `PUT /custompages/{slug}`: Update custom page
- `deleteCustomPage` — `DELETE /custompages/{slug}`: Delete custom page
- `createDoc` — `POST /docs`: Create doc
- `searchDocs` — `POST /docs/search`: Search docs
- `getDoc` — `GET /docs/{slug}`: Get doc
- `updateDoc` — `PUT /docs/{slug}`: Update doc
- `deleteDoc` — `DELETE /docs/{slug}`: Delete doc
- `getErrors` — `GET /errors`: Get errors
- `uploadSwagger` — `POST /swagger`: DEPRECATED.
- `updateSwagger` — `PUT /swagger/{id}`: DEPRECATED.

## Verify

Run `bun test` inside `packages/apisguru-apis-readme.io-2.0.0-openapi/`.
