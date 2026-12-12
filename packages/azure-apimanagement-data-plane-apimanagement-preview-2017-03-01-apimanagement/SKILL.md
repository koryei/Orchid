---
name: azure-apimanagement-data-plane-apimanagement-preview-2017-85be0
description: Call the ApiManagementClient API (version 2017-03-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimanagement. Use when a task mentions ApiManagementClient or operations such as PolicyList, PolicyGet, PolicyCreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimanagement/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimanagement/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `{apimBaseUrl}`.
4. Authentication: API key (`apimkey`).

## Operations (6)

- `PolicyList` — `GET /policies`: Lists all the Global Policy definitions of the Api Management service.
- `PolicyGet` — `GET /policies/{policyId}`: Get the Global policy definition of the Api Management service.
- `PolicyCreateOrUpdate` — `PUT /policies/{policyId}`: Creates or updates the global policy configuration of the Api Management service.
- `PolicyDelete` — `DELETE /policies/{policyId}`: Deletes the global policy configuration of the Api Management Service.
- `PolicySnippetsList` — `GET /policySnippets`: Lists all policy snippets.
- `RegionsList` — `GET /regions`: Lists all azure regions in which the service exists.

## Verify

Run `bun test` inside `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimanagement/`.
