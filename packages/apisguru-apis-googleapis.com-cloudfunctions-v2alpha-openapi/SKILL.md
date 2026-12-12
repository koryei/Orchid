---
name: apisguru-apis-googleapis-com-cloudfunctions-v2alpha-openapi
description: Call the Cloud Functions API API (version v2alpha, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudfunctions-v2alpha-openapi. Use when a task mentions Cloud Functions API or operations such as cloudfunctions.projects.locations.operations.get, cloudfunctions.projects.locations.functions.delete, cloudfunctions.projects.locations.functions.patch.
---

# Cloud Functions API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Functions API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudfunctions-v2alpha-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudfunctions-v2alpha-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudfunctions.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (18)

- `cloudfunctions.projects.locations.operations.get` — `GET /v2alpha/{name}`: Gets the latest state of a long-running operation.
- `cloudfunctions.projects.locations.functions.delete` — `DELETE /v2alpha/{name}`: Deletes a function with the given name from the specified project.
- `cloudfunctions.projects.locations.functions.patch` — `PATCH /v2alpha/{name}`: Updates existing function.
- `cloudfunctions.projects.locations.list` — `GET /v2alpha/{name}/locations`: Lists information about the supported locations for this service.
- `cloudfunctions.projects.locations.operations.list` — `GET /v2alpha/{name}/operations`: Lists operations that match the specified filter in the request.
- `cloudfunctions.projects.locations.functions.abortFunctionUpgrade` — `POST /v2alpha/{name}:abortFunctionUpgrade`: Aborts generation upgrade process for a function with the given name from the specified project.
- `cloudfunctions.projects.locations.functions.commitFunctionUpgrade` — `POST /v2alpha/{name}:commitFunctionUpgrade`: Finalizes the upgrade after which function upgrade can not be rolled back.
- `cloudfunctions.projects.locations.functions.generateDownloadUrl` — `POST /v2alpha/{name}:generateDownloadUrl`: Returns a signed URL for downloading deployed function source code.
- `cloudfunctions.projects.locations.functions.redirectFunctionUpgradeTraffic` — `POST /v2alpha/{name}:redirectFunctionUpgradeTraffic`: Changes the traffic target of a function from the original 1st Gen function to the 2nd Gen copy.
- `cloudfunctions.projects.locations.functions.rollbackFunctionUpgradeTraffic` — `POST /v2alpha/{name}:rollbackFunctionUpgradeTraffic`: Reverts the traffic target of a function from the 2nd Gen copy to the original 1st Gen function.
- `cloudfunctions.projects.locations.functions.setupFunctionUpgradeConfig` — `POST /v2alpha/{name}:setupFunctionUpgradeConfig`: Creates a 2nd Gen copy of the function configuration based on the 1st Gen function with the given…
- `cloudfunctions.projects.locations.functions.list` — `GET /v2alpha/{parent}/functions`: Returns a list of functions that belong to the requested project.
- `cloudfunctions.projects.locations.functions.create` — `POST /v2alpha/{parent}/functions`: Creates a new function.
- `cloudfunctions.projects.locations.functions.generateUploadUrl` — `POST /v2alpha/{parent}/functions:generateUploadUrl`: Returns a signed URL for uploading a function source code.
- `cloudfunctions.projects.locations.runtimes.list` — `GET /v2alpha/{parent}/runtimes`: Returns a list of runtimes that are supported for the requested project.
- `cloudfunctions.projects.locations.functions.getIamPolicy` — `GET /v2alpha/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `cloudfunctions.projects.locations.functions.setIamPolicy` — `POST /v2alpha/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `cloudfunctions.projects.locations.functions.testIamPermissions` — `POST /v2alpha/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudfunctions-v2alpha-openapi/`.
