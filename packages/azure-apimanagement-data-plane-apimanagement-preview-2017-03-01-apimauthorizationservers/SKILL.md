---
name: azure-apimanagement-data-plane-apimanagement-preview-2017-eaf47
description: Call the ApiManagementClient API (version 2017-03-01, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimauthorizationservers. Use when a task mentions ApiManagementClient or operations such as AuthorizationServerList, AuthorizationServerGet, AuthorizationServerCreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimauthorizationservers/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimauthorizationservers/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `{apimBaseUrl}`.
4. Authentication: API key (`apimkey`).

## Operations (5)

- `AuthorizationServerList` — `GET /authorizationServers`: Lists a collection of authorization servers defined within a service instance.
- `AuthorizationServerGet` — `GET /authorizationServers/{authsid}`: Gets the details of the authorization server specified by its identifier.
- `AuthorizationServerCreateOrUpdate` — `PUT /authorizationServers/{authsid}`: Creates new authorization server or updates an existing authorization server.
- `AuthorizationServerDelete` — `DELETE /authorizationServers/{authsid}`: Deletes specific authorization server instance.
- `AuthorizationServerUpdate` — `PATCH /authorizationServers/{authsid}`: Updates the details of the authorization server specified by its identifier.

## Verify

Run `bun test` inside `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimauthorizationservers/`.
