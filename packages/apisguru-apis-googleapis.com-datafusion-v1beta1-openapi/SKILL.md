---
name: apisguru-apis-googleapis-com-datafusion-v1beta1-openapi
description: Call the Cloud Data Fusion API API (version v1beta1, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-datafusion-v1beta1-openapi. Use when a task mentions Cloud Data Fusion API or operations such as datafusion.projects.locations.operations.get, datafusion.projects.locations.operations.delete, datafusion.projects.locations.instances.patch.
---

# Cloud Data Fusion API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Data Fusion API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-datafusion-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-datafusion-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://datafusion.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (18)

- `datafusion.projects.locations.operations.get` — `GET /v1beta1/{name}`: Gets the latest state of a long-running operation.
- `datafusion.projects.locations.operations.delete` — `DELETE /v1beta1/{name}`: Deletes a long-running operation.
- `datafusion.projects.locations.instances.patch` — `PATCH /v1beta1/{name}`: Updates a single Data Fusion instance.
- `datafusion.projects.locations.list` — `GET /v1beta1/{name}/locations`: Lists information about the supported locations for this service.
- `datafusion.projects.locations.operations.list` — `GET /v1beta1/{name}/operations`: Lists operations that match the specified filter in the request.
- `datafusion.projects.locations.operations.cancel` — `POST /v1beta1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `datafusion.projects.locations.instances.restart` — `POST /v1beta1/{name}:restart`: Restart a single Data Fusion instance.
- `datafusion.projects.locations.instances.upgrade` — `POST /v1beta1/{name}:upgrade`: Upgrade a single Data Fusion instance.
- `datafusion.projects.locations.instances.dnsPeerings.list` — `GET /v1beta1/{parent}/dnsPeerings`: Lists DNS peerings for a given resource.
- `datafusion.projects.locations.instances.dnsPeerings.create` — `POST /v1beta1/{parent}/dnsPeerings`: Creates DNS peering on the given resource.
- `datafusion.projects.locations.instances.list` — `GET /v1beta1/{parent}/instances`: Lists Data Fusion instances in the specified project and location.
- `datafusion.projects.locations.instances.create` — `POST /v1beta1/{parent}/instances`: Creates a new Data Fusion instance in the specified project and location.
- `datafusion.projects.locations.instances.namespaces.list` — `GET /v1beta1/{parent}/namespaces`: List namespaces in a given instance
- `datafusion.projects.locations.versions.list` — `GET /v1beta1/{parent}/versions`: Lists possible versions for Data Fusion instances in the specified project and location.
- `datafusion.projects.locations.instances.namespaces.getIamPolicy` — `GET /v1beta1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `datafusion.projects.locations.removeIamPolicy` — `POST /v1beta1/{resource}:removeIamPolicy`: Remove IAM policy that is currently set on the given resource.
- `datafusion.projects.locations.instances.namespaces.setIamPolicy` — `POST /v1beta1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `datafusion.projects.locations.instances.namespaces.testIamPermissions` — `POST /v1beta1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-datafusion-v1beta1-openapi/`.
