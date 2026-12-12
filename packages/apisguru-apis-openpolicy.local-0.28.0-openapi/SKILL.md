---
name: apisguru-apis-openpolicy-local-0-28-0-openapi
description: Call the Open Policy Agent (OPA) REST API API (version 0.28.0, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-openpolicy.local-0.28.0-openapi. Use when a task mentions Open Policy Agent (OPA) REST API or operations such as postSimpleQuery, getHealth, getDocumentWithWebHook.
---

# Open Policy Agent (OPA) REST API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Open Policy Agent (OPA) REST API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-openpolicy.local-0.28.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-openpolicy.local-0.28.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://openpolicy.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (16)

- `postSimpleQuery` — `POST /`: Execute a simple query
- `getHealth` — `GET /health`: Health
- `getDocumentWithWebHook` — `POST /v0/data/{path}`: Get a document (with webhook)
- `postCompile` — `POST /v1/compile`: Compile
- `getConfig` — `GET /v1/config`: Get configurations
- `getDocument` — `GET /v1/data/{path}`: Get a document
- `putDocument` — `PUT /v1/data/{path}`: Create or overwrite a document
- `getDocumentWithPath` — `POST /v1/data/{path}`: Get a document (with input)
- `deleteDocument` — `DELETE /v1/data/{path}`: Delete a document
- `patchDocument` — `PATCH /v1/data/{path}`: Update a document
- `getPolicies` — `GET /v1/policies`: List policies
- `getPolicyModule` — `GET /v1/policies/{id}`: Get a policy module
- `putPolicyModule` — `PUT /v1/policies/{id}`: Create or update a policy module
- `deletePolicyModule` — `DELETE /v1/policies/{id}`: Delete a policy module
- `getQuery` — `GET /v1/query`: Execute an ad-hoc query (simple)
- `postQuery` — `POST /v1/query`: Execute an ad-hoc query (complex)

## Verify

Run `bun test` inside `packages/apisguru-apis-openpolicy.local-0.28.0-openapi/`.
