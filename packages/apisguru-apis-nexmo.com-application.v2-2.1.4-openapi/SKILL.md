---
name: apisguru-apis-nexmo-com-application-v2-2-1-4-openapi
description: Call the Application API API (version 2.1.4, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nexmo.com-application.v2-2.1.4-openapi. Use when a task mentions Application API or operations such as listApplication, createApplication, getApplication.
---

# Application API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Application API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nexmo.com-application.v2-2.1.4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nexmo.com-application.v2-2.1.4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.nexmo.com/v2/applications`.
4. Authentication: HTTP Basic (`basicAuth`).

## Operations (5)

- `listApplication` — `GET /`: List available applications
- `createApplication` — `POST /`: Create an application
- `getApplication` — `GET /{id}`: Get an application
- `updateApplication` — `PUT /{id}`: Update an application
- `deleteApplication` — `DELETE /{id}`: Delete an application

## Verify

Run `bun test` inside `packages/apisguru-apis-nexmo.com-application.v2-2.1.4-openapi/`.
