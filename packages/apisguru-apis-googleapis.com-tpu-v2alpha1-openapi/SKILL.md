---
name: apisguru-apis-googleapis-com-tpu-v2alpha1-openapi
description: Call the Cloud TPU API API (version v2alpha1, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-tpu-v2alpha1-openapi. Use when a task mentions Cloud TPU API or operations such as tpu.projects.locations.runtimeVersions.get, tpu.projects.locations.queuedResources.delete, tpu.projects.locations.nodes.patch.
---

# Cloud TPU API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud TPU API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-tpu-v2alpha1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-tpu-v2alpha1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://tpu.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (19)

- `tpu.projects.locations.runtimeVersions.get` — `GET /v2alpha1/{name}`: Gets a runtime version.
- `tpu.projects.locations.queuedResources.delete` — `DELETE /v2alpha1/{name}`: Deletes a QueuedResource TPU instance.
- `tpu.projects.locations.nodes.patch` — `PATCH /v2alpha1/{name}`: Updates the configurations of a node.
- `tpu.projects.locations.list` — `GET /v2alpha1/{name}/locations`: Lists information about the supported locations for this service.
- `tpu.projects.locations.operations.list` — `GET /v2alpha1/{name}/operations`: Lists operations that match the specified filter in the request.
- `tpu.projects.locations.operations.cancel` — `POST /v2alpha1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `tpu.projects.locations.nodes.getGuestAttributes` — `POST /v2alpha1/{name}:getGuestAttributes`: Retrieves the guest attributes for the node.
- `tpu.projects.locations.queuedResources.reset` — `POST /v2alpha1/{name}:reset`: Resets a QueuedResource TPU instance
- `tpu.projects.locations.nodes.simulateMaintenanceEvent` — `POST /v2alpha1/{name}:simulateMaintenanceEvent`: Simulates a maintenance event.
- `tpu.projects.locations.nodes.start` — `POST /v2alpha1/{name}:start`: Starts a node.
- `tpu.projects.locations.nodes.stop` — `POST /v2alpha1/{name}:stop`: Stops a node.
- `tpu.projects.locations.acceleratorTypes.list` — `GET /v2alpha1/{parent}/acceleratorTypes`: Lists accelerator types supported by this API.
- `tpu.projects.locations.nodes.list` — `GET /v2alpha1/{parent}/nodes`: Lists nodes.
- `tpu.projects.locations.nodes.create` — `POST /v2alpha1/{parent}/nodes`: Creates a node.
- `tpu.projects.locations.queuedResources.list` — `GET /v2alpha1/{parent}/queuedResources`: Lists queued resources.
- `tpu.projects.locations.queuedResources.create` — `POST /v2alpha1/{parent}/queuedResources`: Creates a QueuedResource TPU instance.
- `tpu.projects.locations.reservations.list` — `GET /v2alpha1/{parent}/reservations`: Retrieves the reservations for the given project in the given location.
- `tpu.projects.locations.runtimeVersions.list` — `GET /v2alpha1/{parent}/runtimeVersions`: Lists runtime versions supported by this API.
- `tpu.projects.locations.generateServiceIdentity` — `POST /v2alpha1/{parent}:generateServiceIdentity`: Generates the Cloud TPU service identity for the project.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-tpu-v2alpha1-openapi/`.
