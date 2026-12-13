---
name: apisguru-apis-googleapis-com-eventarc-v1-openapi
description: Call the Eventarc API API (version v1, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-eventarc-v1-openapi. Use when a task mentions Eventarc API or operations such as eventarc.projects.locations.triggers.get, eventarc.projects.locations.triggers.delete, eventarc.projects.locations.triggers.patch.
---

# Eventarc API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Eventarc API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-eventarc-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-eventarc-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://eventarc.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (16)

- `eventarc.projects.locations.triggers.get` — `GET /v1/{name}`: Get a single trigger.
- `eventarc.projects.locations.triggers.delete` — `DELETE /v1/{name}`: Delete a single trigger.
- `eventarc.projects.locations.triggers.patch` — `PATCH /v1/{name}`: Update a single trigger.
- `eventarc.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `eventarc.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `eventarc.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `eventarc.projects.locations.channelConnections.list` — `GET /v1/{parent}/channelConnections`: List channel connections.
- `eventarc.projects.locations.channelConnections.create` — `POST /v1/{parent}/channelConnections`: Create a new ChannelConnection in a particular project and location.
- `eventarc.projects.locations.channels.list` — `GET /v1/{parent}/channels`: List channels.
- `eventarc.projects.locations.channels.create` — `POST /v1/{parent}/channels`: Create a new channel in a particular project and location.
- `eventarc.projects.locations.providers.list` — `GET /v1/{parent}/providers`: List providers.
- `eventarc.projects.locations.triggers.list` — `GET /v1/{parent}/triggers`: List triggers.
- `eventarc.projects.locations.triggers.create` — `POST /v1/{parent}/triggers`: Create a new trigger in a particular project and location.
- `eventarc.projects.locations.triggers.getIamPolicy` — `GET /v1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `eventarc.projects.locations.triggers.setIamPolicy` — `POST /v1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `eventarc.projects.locations.triggers.testIamPermissions` — `POST /v1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-eventarc-v1-openapi/`.
