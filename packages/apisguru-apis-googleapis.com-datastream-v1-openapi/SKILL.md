---
name: apisguru-apis-googleapis-com-datastream-v1-openapi
description: Call the Datastream API API (version v1, 21 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-datastream-v1-openapi. Use when a task mentions Datastream API or operations such as datastream.projects.locations.streams.objects.get, datastream.projects.locations.streams.delete, datastream.projects.locations.streams.patch.
---

# Datastream API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Datastream API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-datastream-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-datastream-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://datastream.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (21)

- `datastream.projects.locations.streams.objects.get` — `GET /v1/{name}`: Use this method to get details about a stream object.
- `datastream.projects.locations.streams.delete` — `DELETE /v1/{name}`: Use this method to delete a stream.
- `datastream.projects.locations.streams.patch` — `PATCH /v1/{name}`: Use this method to update the configuration of a stream.
- `datastream.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `datastream.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `datastream.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `datastream.projects.locations.fetchStaticIps` — `GET /v1/{name}:fetchStaticIps`: The FetchStaticIps API call exposes the static IP addresses used by Datastream.
- `datastream.projects.locations.streams.run` — `POST /v1/{name}:run`: Use this method to start, resume or recover a stream with a non default CDC strategy.
- `datastream.projects.locations.streams.objects.startBackfillJob` — `POST /v1/{object}:startBackfillJob`: Use this method to start a backfill job for the specified stream object.
- `datastream.projects.locations.streams.objects.stopBackfillJob` — `POST /v1/{object}:stopBackfillJob`: Use this method to stop a backfill job for the specified stream object.
- `datastream.projects.locations.connectionProfiles.list` — `GET /v1/{parent}/connectionProfiles`: Use this method to list connection profiles created in a project and location.
- `datastream.projects.locations.connectionProfiles.create` — `POST /v1/{parent}/connectionProfiles`: Use this method to create a connection profile in a project and location.
- `datastream.projects.locations.connectionProfiles.discover` — `POST /v1/{parent}/connectionProfiles:discover`: Use this method to discover a connection profile.
- `datastream.projects.locations.streams.objects.list` — `GET /v1/{parent}/objects`: Use this method to list the objects of a specific stream.
- `datastream.projects.locations.streams.objects.lookup` — `POST /v1/{parent}/objects:lookup`: Use this method to look up a stream object by its source object identifier.
- `datastream.projects.locations.privateConnections.list` — `GET /v1/{parent}/privateConnections`: Use this method to list private connectivity configurations in a project and location.
- `datastream.projects.locations.privateConnections.create` — `POST /v1/{parent}/privateConnections`: Use this method to create a private connectivity configuration.
- `datastream.projects.locations.privateConnections.routes.list` — `GET /v1/{parent}/routes`: Use this method to list routes created for a private connectivity configuration in a project and…
- `datastream.projects.locations.privateConnections.routes.create` — `POST /v1/{parent}/routes`: Use this method to create a route for a private connectivity configuration in a project and…
- `datastream.projects.locations.streams.list` — `GET /v1/{parent}/streams`: Use this method to list streams in a project and location.
- `datastream.projects.locations.streams.create` — `POST /v1/{parent}/streams`: Use this method to create a stream.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-datastream-v1-openapi/`.
