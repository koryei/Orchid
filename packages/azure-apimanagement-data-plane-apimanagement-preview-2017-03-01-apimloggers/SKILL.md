---
name: azure-apimanagement-data-plane-apimanagement-preview-2017-7a836
description: Call the ApiManagementClient API (version 2017-03-01, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimloggers. Use when a task mentions ApiManagementClient or operations such as LoggerList, LoggerGet, LoggerCreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimloggers/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimloggers/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `{apimBaseUrl}`.
4. Authentication: API key (`apimkey`).

## Operations (5)

- `LoggerList` — `GET /loggers`: Lists a collection of loggers in the specified service instance.
- `LoggerGet` — `GET /loggers/{loggerid}`: Gets the details of the logger specified by its identifier.
- `LoggerCreateOrUpdate` — `PUT /loggers/{loggerid}`: Creates or Updates a logger.
- `LoggerDelete` — `DELETE /loggers/{loggerid}`: Deletes the specified logger.
- `LoggerUpdate` — `PATCH /loggers/{loggerid}`: Updates an existing logger.

## Verify

Run `bun test` inside `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimloggers/`.
