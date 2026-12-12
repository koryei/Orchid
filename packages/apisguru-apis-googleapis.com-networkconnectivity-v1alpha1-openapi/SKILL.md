---
name: apisguru-apis-googleapis-com-networkconnectivity-v1alpha1-9d74b
description: Call the Network Connectivity API API (version v1alpha1, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-networkconnectivity-v1alpha1-openapi. Use when a task mentions Network Connectivity API or operations such as networkconnectivity.projects.locations.spokes.get, networkconnectivity.projects.locations.spokes.delete, networkconnectivity.projects.locations.spokes.patch.
---

# Network Connectivity API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Network Connectivity API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-networkconnectivity-v1alpha1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-networkconnectivity-v1alpha1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://networkconnectivity.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (15)

- `networkconnectivity.projects.locations.spokes.get` — `GET /v1alpha1/{name}`: Gets details about a Network Connectivity Center spoke.
- `networkconnectivity.projects.locations.spokes.delete` — `DELETE /v1alpha1/{name}`: Deletes a Network Connectivity Center spoke.
- `networkconnectivity.projects.locations.spokes.patch` — `PATCH /v1alpha1/{name}`: Updates the parameters of a Network Connectivity Center spoke.
- `networkconnectivity.projects.locations.list` — `GET /v1alpha1/{name}/locations`: Lists information about the supported locations for this service.
- `networkconnectivity.projects.locations.operations.list` — `GET /v1alpha1/{name}/operations`: Lists operations that match the specified filter in the request.
- `networkconnectivity.projects.locations.operations.cancel` — `POST /v1alpha1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `networkconnectivity.projects.locations.global.hubs.list` — `GET /v1alpha1/{parent}/hubs`: Lists the Network Connectivity Center hubs associated with a given project.
- `networkconnectivity.projects.locations.global.hubs.create` — `POST /v1alpha1/{parent}/hubs`: Creates a new Network Connectivity Center hub in the specified project.
- `networkconnectivity.projects.locations.internalRanges.list` — `GET /v1alpha1/{parent}/internalRanges`: Lists internal ranges in a given project and location.
- `networkconnectivity.projects.locations.internalRanges.create` — `POST /v1alpha1/{parent}/internalRanges`: Creates a new internal range in a given project and location.
- `networkconnectivity.projects.locations.spokes.list` — `GET /v1alpha1/{parent}/spokes`: Lists the Network Connectivity Center spokes in a specified project and location.
- `networkconnectivity.projects.locations.spokes.create` — `POST /v1alpha1/{parent}/spokes`: Creates a Network Connectivity Center spoke.
- `networkconnectivity.projects.locations.spokes.getIamPolicy` — `GET /v1alpha1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `networkconnectivity.projects.locations.spokes.setIamPolicy` — `POST /v1alpha1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `networkconnectivity.projects.locations.spokes.testIamPermissions` — `POST /v1alpha1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-networkconnectivity-v1alpha1-openapi/`.
