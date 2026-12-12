---
name: azure-apimanagement-data-plane-apimanagement-preview-2017-eaa61
description: Call the ApiManagementClient API (version 2017-03-01, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimproperties. Use when a task mentions ApiManagementClient or operations such as PropertyList, PropertyGet, PropertyCreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimproperties/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimproperties/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `{apimBaseUrl}`.
4. Authentication: API key (`apimkey`).

## Operations (5)

- `PropertyList` — `GET /properties`: Lists a collection of properties defined within a service instance.
- `PropertyGet` — `GET /properties/{propId}`: Gets the details of the property specified by its identifier.
- `PropertyCreateOrUpdate` — `PUT /properties/{propId}`: Creates or updates a property.
- `PropertyDelete` — `DELETE /properties/{propId}`: Deletes specific property from the API Management service instance.
- `PropertyUpdate` — `PATCH /properties/{propId}`: Updates the specific property.

## Verify

Run `bun test` inside `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimproperties/`.
