---
name: apisguru-apis-carbone-io-1-2-0-openapi
description: Call the Carbone API API (version 1.2.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-carbone.io-1.2.0-openapi. Use when a task mentions Carbone API or operations such as GET /render/{renderId}, POST /render/{templateId}, GET /status.
---

# Carbone API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Carbone API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-carbone.io-1.2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-carbone.io-1.2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.carbone.io`.
4. Authentication: HTTP Bearer (`bearerAuth`).

## Operations (6)

- `GET /render/{renderId}`: Retreive a generated document from a render ID.
- `POST /render/{templateId}`: Generate a document from a template ID, and a JSON data-set
- `GET /status`: Fetch the API status and version
- `POST /template`: Upload a template.
- `GET /template/{templateId}`: Download a template from a template ID
- `DELETE /template/{templateId}`: Delete a template from a template ID

## Verify

Run `bun test` inside `packages/apisguru-apis-carbone.io-1.2.0-openapi/`.
