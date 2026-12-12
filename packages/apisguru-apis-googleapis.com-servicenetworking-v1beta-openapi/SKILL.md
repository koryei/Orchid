---
name: apisguru-apis-googleapis-com-servicenetworking-v1beta-openapi
description: Call the Service Networking API API (version v1beta, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-servicenetworking-v1beta-openapi. Use when a task mentions Service Networking API or operations such as servicenetworking.operations.get, servicenetworking.services.updateConnections, servicenetworking.services.connections.list.
---

# Service Networking API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Service Networking API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-servicenetworking-v1beta-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-servicenetworking-v1beta-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://servicenetworking.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (6)

- `servicenetworking.operations.get` — `GET /v1beta/{name}`: Gets the latest state of a long-running operation.
- `servicenetworking.services.updateConnections` — `PATCH /v1beta/{name}/connections`: Updates the allocated ranges that are assigned to a connection.
- `servicenetworking.services.connections.list` — `GET /v1beta/{parent}/connections`: List the private connections that are configured in a service consumer's VPC network.
- `servicenetworking.services.connections.create` — `POST /v1beta/{parent}/connections`: Creates a private connection that establishes a VPC Network Peering connection to a VPC network in…
- `servicenetworking.services.addSubnetwork` — `POST /v1beta/{parent}:addSubnetwork`: For service producers, provisions a new subnet in a peered service's shared VPC network in the…
- `servicenetworking.services.searchRange` — `POST /v1beta/{parent}:searchRange`: Service producers can use this method to find a currently unused range within consumer allocated…

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-servicenetworking-v1beta-openapi/`.
