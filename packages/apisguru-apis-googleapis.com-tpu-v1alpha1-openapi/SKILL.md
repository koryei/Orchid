---
name: apisguru-apis-googleapis-com-tpu-v1alpha1-openapi
description: Call the Cloud TPU API API (version v1alpha1, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-tpu-v1alpha1-openapi. Use when a task mentions Cloud TPU API or operations such as tpu.projects.locations.tensorflowVersions.get, tpu.projects.locations.operations.delete, tpu.projects.locations.list.
---

# Cloud TPU API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud TPU API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-tpu-v1alpha1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-tpu-v1alpha1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://tpu.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (12)

- `tpu.projects.locations.tensorflowVersions.get` — `GET /v1alpha1/{name}`: Gets TensorFlow Version.
- `tpu.projects.locations.operations.delete` — `DELETE /v1alpha1/{name}`: Deletes a long-running operation.
- `tpu.projects.locations.list` — `GET /v1alpha1/{name}/locations`: Lists information about the supported locations for this service.
- `tpu.projects.locations.operations.list` — `GET /v1alpha1/{name}/operations`: Lists operations that match the specified filter in the request.
- `tpu.projects.locations.operations.cancel` — `POST /v1alpha1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `tpu.projects.locations.nodes.reimage` — `POST /v1alpha1/{name}:reimage`: Reimages a node's OS.
- `tpu.projects.locations.nodes.start` — `POST /v1alpha1/{name}:start`: Starts a node.
- `tpu.projects.locations.nodes.stop` — `POST /v1alpha1/{name}:stop`: Stops a node.
- `tpu.projects.locations.acceleratorTypes.list` — `GET /v1alpha1/{parent}/acceleratorTypes`: Lists accelerator types supported by this API.
- `tpu.projects.locations.nodes.list` — `GET /v1alpha1/{parent}/nodes`: Lists nodes.
- `tpu.projects.locations.nodes.create` — `POST /v1alpha1/{parent}/nodes`: Creates a node.
- `tpu.projects.locations.tensorflowVersions.list` — `GET /v1alpha1/{parent}/tensorflowVersions`: Lists TensorFlow versions supported by this API.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-tpu-v1alpha1-openapi/`.
