---
name: apisguru-apis-googleapis-com-networkconnectivity-v1-openapi
description: Call the Network Connectivity API API (version v1, 30 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-networkconnectivity-v1-openapi. Use when a task mentions Network Connectivity API or operations such as networkconnectivity.projects.locations.spokes.get, networkconnectivity.projects.locations.spokes.delete, networkconnectivity.projects.locations.spokes.patch.
---

# Network Connectivity API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Network Connectivity API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-networkconnectivity-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-networkconnectivity-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://networkconnectivity.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 30 shown)

- `networkconnectivity.projects.locations.spokes.get` — `GET /v1/{name}`: Gets details about a Network Connectivity Center spoke.
- `networkconnectivity.projects.locations.spokes.delete` — `DELETE /v1/{name}`: Deletes a Network Connectivity Center spoke.
- `networkconnectivity.projects.locations.spokes.patch` — `PATCH /v1/{name}`: Updates the parameters of a Network Connectivity Center spoke.
- `networkconnectivity.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `networkconnectivity.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `networkconnectivity.projects.locations.global.hubs.acceptSpoke` — `POST /v1/{name}:acceptSpoke`: Accepts a proposal to attach a Network Connectivity Center spoke to a hub.
- `networkconnectivity.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `networkconnectivity.projects.locations.global.hubs.listSpokes` — `GET /v1/{name}:listSpokes`: Lists the Network Connectivity Center spokes associated with a specified hub and location.
- `networkconnectivity.projects.locations.global.hubs.rejectSpoke` — `POST /v1/{name}:rejectSpoke`: Rejects a Network Connectivity Center spoke from being attached to a hub.
- `networkconnectivity.projects.locations.global.hubs.groups.list` — `GET /v1/{parent}/groups`: Lists groups in a given hub.
- `networkconnectivity.projects.locations.global.hubs.list` — `GET /v1/{parent}/hubs`: Lists the Network Connectivity Center hubs associated with a given project.
- `networkconnectivity.projects.locations.global.hubs.create` — `POST /v1/{parent}/hubs`: Creates a new Network Connectivity Center hub in the specified project.
- `networkconnectivity.projects.locations.internalRanges.list` — `GET /v1/{parent}/internalRanges`: Lists internal ranges in a given project and location.
- `networkconnectivity.projects.locations.internalRanges.create` — `POST /v1/{parent}/internalRanges`: Creates a new internal range in a given project and location.
- `networkconnectivity.projects.locations.global.policyBasedRoutes.list` — `GET /v1/{parent}/policyBasedRoutes`: Lists policy-based routes in a given project and location.
- `networkconnectivity.projects.locations.global.policyBasedRoutes.create` — `POST /v1/{parent}/policyBasedRoutes`: Creates a new policy-based route in a given project and location.
- `networkconnectivity.projects.locations.global.hubs.routeTables.list` — `GET /v1/{parent}/routeTables`: Lists route tables in a given hub.
- `networkconnectivity.projects.locations.global.hubs.routeTables.routes.list` — `GET /v1/{parent}/routes`: Lists routes in a given route table.
- `networkconnectivity.projects.locations.serviceClasses.list` — `GET /v1/{parent}/serviceClasses`: Lists ServiceClasses in a given project and location.
- `networkconnectivity.projects.locations.serviceConnectionMaps.list` — `GET /v1/{parent}/serviceConnectionMaps`: Lists ServiceConnectionMaps in a given project and location.
- `networkconnectivity.projects.locations.serviceConnectionMaps.create` — `POST /v1/{parent}/serviceConnectionMaps`: Creates a new ServiceConnectionMap in a given project and location.
- `networkconnectivity.projects.locations.serviceConnectionPolicies.list` — `GET /v1/{parent}/serviceConnectionPolicies`: Lists ServiceConnectionPolicies in a given project and location.
- `networkconnectivity.projects.locations.serviceConnectionPolicies.create` — `POST /v1/{parent}/serviceConnectionPolicies`: Creates a new ServiceConnectionPolicy in a given project and location.
- `networkconnectivity.projects.locations.serviceConnectionTokens.list` — `GET /v1/{parent}/serviceConnectionTokens`: Lists ServiceConnectionTokens in a given project and location.
- `networkconnectivity.projects.locations.serviceConnectionTokens.create` — `POST /v1/{parent}/serviceConnectionTokens`: Creates a new ServiceConnectionToken in a given project and location.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-networkconnectivity-v1-openapi/`.
