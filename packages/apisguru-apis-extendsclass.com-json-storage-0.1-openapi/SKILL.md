---
name: apisguru-apis-extendsclass-com-json-storage-0-1-openapi
description: Call the JSON storage API (version 0.1, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-extendsclass.com-json-storage-0.1-openapi. Use when a task mentions JSON storage or operations such as POST /bin, GET /bin/{id}, PUT /bin/{id}.
---

# JSON storage

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the JSON storage API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-extendsclass.com-json-storage-0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-extendsclass.com-json-storage-0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://extendsclass.com/api/json-storage`.
4. Authentication: none declared in the OpenAPI document.

## Operations (5)

- `POST /bin`: Create a json bin
- `GET /bin/{id}`: Return a json bin
- `PUT /bin/{id}`: Update a json bin
- `DELETE /bin/{id}`: Delete a json bin
- `PATCH /bin/{id}`: Partially update a json bin with JSON Merge Patch

## Verify

Run `bun test` inside `packages/apisguru-apis-extendsclass.com-json-storage-0.1-openapi/`.
