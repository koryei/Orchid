---
name: apisguru-apis-docker-com-engine-1-33-openapi
description: Call the Docker Engine API API (version 1.33, 105 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-docker.com-engine-1.33-openapi. Use when a task mentions Docker Engine API or operations such as SystemPing, SystemAuth, ImageBuild.
---

# Docker Engine API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Docker Engine API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-docker.com-engine-1.33-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-docker.com-engine-1.33-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/v1.33`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 105 shown)

- `SystemPing` — `GET /_ping`: Ping
- `SystemAuth` — `POST /auth`: Check auth configuration
- `ImageBuild` — `POST /build`: Build an image
- `BuildPrune` — `POST /build/prune`: Delete builder cache
- `ImageCommit` — `POST /commit`: Create a new image from a container
- `ConfigList` — `GET /configs`: List configs
- `ConfigCreate` — `POST /configs/create`: Create a config
- `ConfigInspect` — `GET /configs/{id}`: Inspect a config
- `ConfigDelete` — `DELETE /configs/{id}`: Delete a config
- `ConfigUpdate` — `POST /configs/{id}/update`: Update a Config
- `ContainerCreate` — `POST /containers/create`: Create a container
- `ContainerList` — `GET /containers/json`: List containers
- `ContainerPrune` — `POST /containers/prune`: Delete stopped containers
- `ContainerDelete` — `DELETE /containers/{id}`: Remove a container
- `ContainerArchive` — `GET /containers/{id}/archive`: Get an archive of a filesystem resource in a container
- `PutContainerArchive` — `PUT /containers/{id}/archive`: Extract an archive of files or folders to a directory in a container
- `ContainerArchiveInfo` — `HEAD /containers/{id}/archive`: Get information about files in a container
- `ContainerAttach` — `POST /containers/{id}/attach`: Attach to a container
- `ContainerAttachWebsocket` — `GET /containers/{id}/attach/ws`: Attach to a container via a websocket
- `ContainerChanges` — `GET /containers/{id}/changes`: Get changes on a container’s filesystem
- `ContainerExec` — `POST /containers/{id}/exec`: Create an exec instance
- `ContainerExport` — `GET /containers/{id}/export`: Export a container
- `ContainerInspect` — `GET /containers/{id}/json`: Inspect a container
- `ContainerKill` — `POST /containers/{id}/kill`: Kill a container
- `ContainerLogs` — `GET /containers/{id}/logs`: Get container logs

## Verify

Run `bun test` inside `packages/apisguru-apis-docker.com-engine-1.33-openapi/`.
