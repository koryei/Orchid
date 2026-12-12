---
name: apisguru-apis-swagger-io-generator-2-4-31-swagger
description: Call the Swagger Generator API (version 2.4.31, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-swagger.io-generator-2.4.31-swagger. Use when a task mentions Swagger Generator or operations such as clientOptions, getClientOptions, generateClient.
---

# Swagger Generator

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Swagger Generator API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-swagger.io-generator-2.4.31-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-swagger.io-generator-2.4.31-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://generator.swagger.io/api`.
4. Authentication: none declared in the OpenAPI document.

## Operations (7)

- `clientOptions` — `GET /gen/clients`: Gets languages supported by the client generator
- `getClientOptions` — `GET /gen/clients/{language}`: Returns options for a client library
- `generateClient` — `POST /gen/clients/{language}`: Generates a client library
- `downloadFile` — `GET /gen/download/{fileId}`: Downloads a pre-generated file
- `serverOptions` — `GET /gen/servers`: Gets languages supported by the server generator
- `getServerOptions` — `GET /gen/servers/{framework}`: Returns options for a server framework
- `generateServerForLanguage` — `POST /gen/servers/{framework}`: Generates a server library

## Verify

Run `bun test` inside `packages/apisguru-apis-swagger.io-generator-2.4.31-swagger/`.
