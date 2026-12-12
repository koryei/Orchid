---
name: azure-apimanagement-data-plane-apimanagement-preview-2017-b7742
description: Call the ApiManagementClient API (version 2017-03-01, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimbackends. Use when a task mentions ApiManagementClient or operations such as BackendList, BackendGet, BackendCreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimbackends/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimbackends/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `{apimBaseUrl}`.
4. Authentication: API key (`apimkey`).

## Operations (5)

- `BackendList` — `GET /backends`: Lists a collection of backends in the specified service instance.
- `BackendGet` — `GET /backends/{backendid}`: Gets the details of the backend specified by its identifier.
- `BackendCreateOrUpdate` — `PUT /backends/{backendid}`: Creates or Updates a backend.
- `BackendDelete` — `DELETE /backends/{backendid}`: Deletes the specified backend.
- `BackendUpdate` — `PATCH /backends/{backendid}`: Updates an existing backend.

## Verify

Run `bun test` inside `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimbackends/`.
