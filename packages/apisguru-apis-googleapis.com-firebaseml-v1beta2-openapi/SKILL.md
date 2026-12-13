---
name: apisguru-apis-googleapis-com-firebaseml-v1beta2-openapi
description: Call the Firebase ML API API (version v1beta2, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-firebaseml-v1beta2-openapi. Use when a task mentions Firebase ML API or operations such as firebaseml.projects.operations.get, firebaseml.projects.models.delete, firebaseml.projects.models.patch.
---

# Firebase ML API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Firebase ML API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-firebaseml-v1beta2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-firebaseml-v1beta2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://firebaseml.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (6)

- `firebaseml.projects.operations.get` — `GET /v1beta2/{name}`: Gets the latest state of a long-running operation.
- `firebaseml.projects.models.delete` — `DELETE /v1beta2/{name}`: Deletes a model
- `firebaseml.projects.models.patch` — `PATCH /v1beta2/{name}`: Updates a model.
- `firebaseml.projects.models.download` — `GET /v1beta2/{name}:download`: Gets Download information for a model.
- `firebaseml.projects.models.list` — `GET /v1beta2/{parent}/models`: Lists the models
- `firebaseml.projects.models.create` — `POST /v1beta2/{parent}/models`: Creates a model in Firebase ML.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-firebaseml-v1beta2-openapi/`.
