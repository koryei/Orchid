---
name: apisguru-apis-bluemix-net-containers-3-0-0-openapi
description: Call the IBM Containers API API (version 3.0.0, 47 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-bluemix.net-containers-3.0.0-openapi. Use when a task mentions IBM Containers API or operations such as POST /build, POST /containers/create, GET /containers/floating-ips.
---

# IBM Containers API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the IBM Containers API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-bluemix.net-containers-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-bluemix.net-containers-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://containers-api.ng.bluemix.net/v3`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 47 shown)

- `POST /build`: Build a Docker image from a Dockerfile
- `POST /containers/create`: Create and start a single container
- `GET /containers/floating-ips`: List available public IP addresses in a space
- `POST /containers/floating-ips/request`: Request a public IP address for a space
- `POST /containers/floating-ips/{ip}/release`: Release public IP address
- `GET /containers/groups`: List all container groups in a space
- `POST /containers/groups`: Create and start a container group.
- `GET /containers/groups/{name_or_id}`: Inspect a container group.
- `DELETE /containers/groups/{name_or_id}`: Stop and delete all container instances in a container group.
- `PATCH /containers/groups/{name_or_id}`: Update a container group.
- `POST /containers/groups/{name_or_id}/maproute`: Map a public route to a container group.
- `POST /containers/groups/{name_or_id}/unmaproute`: Unmap a public route from a container group
- `GET /containers/json`: List single containers in a space.
- `GET /containers/messages`: List messages for the user
- `GET /containers/quota`: Retrieve organization and space specific quota
- `PUT /containers/quota`: Update space quota
- `GET /containers/usage`: List container sizes and quota limits
- `GET /containers/version`: List latest API version
- `GET /containers/{id}/status`: List the current state of a container.
- `DELETE /containers/{name_or_id}`: Remove a single container
- `POST /containers/{name_or_id}/floating-ips/{ip}/bind`: Bind a public IP address to a single container
- `POST /containers/{name_or_id}/floating-ips/{ip}/unbind`: Unbind a public IP address from a container
- `GET /containers/{name_or_id}/json`: Inspect a single container
- `POST /containers/{name_or_id}/pause`: Pause a single container
- `POST /containers/{name_or_id}/rename`: Rename a single container

## Verify

Run `bun test` inside `packages/apisguru-apis-bluemix.net-containers-3.0.0-openapi/`.
