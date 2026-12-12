---
name: apisguru-apis-googleapis-com-cloudfunctions-v1-openapi
description: Call the Cloud Functions API API (version v1, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudfunctions-v1-openapi. Use when a task mentions Cloud Functions API or operations such as cloudfunctions.operations.list, cloudfunctions.projects.locations.functions.create, cloudfunctions.projects.locations.functions.get.
---

# Cloud Functions API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Functions API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudfunctions-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudfunctions-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudfunctions.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (13)

- `cloudfunctions.operations.list` — `GET /v1/operations`: Lists operations that match the specified filter in the request.
- `cloudfunctions.projects.locations.functions.create` — `POST /v1/{location}/functions`: Creates a new function.
- `cloudfunctions.projects.locations.functions.get` — `GET /v1/{name}`: Returns a function with the given name from the requested project.
- `cloudfunctions.projects.locations.functions.delete` — `DELETE /v1/{name}`: Deletes a function with the given name from the specified project.
- `cloudfunctions.projects.locations.functions.patch` — `PATCH /v1/{name}`: Updates existing function.
- `cloudfunctions.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `cloudfunctions.projects.locations.functions.call` — `POST /v1/{name}:call`: Synchronously invokes a deployed Cloud Function.
- `cloudfunctions.projects.locations.functions.generateDownloadUrl` — `POST /v1/{name}:generateDownloadUrl`: Returns a signed URL for downloading deployed function source code.
- `cloudfunctions.projects.locations.functions.list` — `GET /v1/{parent}/functions`: Returns a list of functions that belong to the requested project.
- `cloudfunctions.projects.locations.functions.generateUploadUrl` — `POST /v1/{parent}/functions:generateUploadUrl`: Returns a signed URL for uploading a function source code.
- `cloudfunctions.projects.locations.functions.getIamPolicy` — `GET /v1/{resource}:getIamPolicy`: Gets the IAM access control policy for a function.
- `cloudfunctions.projects.locations.functions.setIamPolicy` — `POST /v1/{resource}:setIamPolicy`: Sets the IAM access control policy on the specified function.
- `cloudfunctions.projects.locations.functions.testIamPermissions` — `POST /v1/{resource}:testIamPermissions`: Tests the specified permissions against the IAM access control policy for a function.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudfunctions-v1-openapi/`.
