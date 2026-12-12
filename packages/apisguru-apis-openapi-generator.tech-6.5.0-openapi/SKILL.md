---
name: apisguru-apis-openapi-generator-tech-6-5-0-openapi
description: Call the OpenAPI Generator Online API (version 6.5.0, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-openapi-generator.tech-6.5.0-openapi. Use when a task mentions OpenAPI Generator Online or operations such as clientOptions, getClientOptions, generateClient.
---

# OpenAPI Generator Online

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the OpenAPI Generator Online API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-openapi-generator.tech-6.5.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-openapi-generator.tech-6.5.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//api.openapi-generator.tech`.
4. Authentication: none declared in the OpenAPI document.

## Operations (7)

- `clientOptions` — `GET /api/gen/clients`: Gets languages supported by the client generator
- `getClientOptions` — `GET /api/gen/clients/{language}`: Returns options for a client library
- `generateClient` — `POST /api/gen/clients/{language}`: Generates a client library
- `downloadFile` — `GET /api/gen/download/{fileId}`: Downloads a pre-generated file
- `serverOptions` — `GET /api/gen/servers`: Gets languages supported by the server generator
- `getServerOptions` — `GET /api/gen/servers/{framework}`: Returns options for a server framework
- `generateServerForLanguage` — `POST /api/gen/servers/{framework}`: Generates a server library

## Verify

Run `bun test` inside `packages/apisguru-apis-openapi-generator.tech-6.5.0-openapi/`.
