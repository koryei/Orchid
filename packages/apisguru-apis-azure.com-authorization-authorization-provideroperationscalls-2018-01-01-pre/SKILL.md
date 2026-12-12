---
name: apisguru-apis-azure-com-authorization-authorization-provid-9c53d
description: Call the AuthorizationManagementClient API (version 2018-01-01-preview, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-authorization-authorization-provideroperationscalls-2018-01-01-pre. Use when a task mentions AuthorizationManagementClient or operations such as ProviderOperationsMetadataList, ProviderOperationsMetadataGet.
---

# AuthorizationManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AuthorizationManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-authorization-authorization-provideroperationscalls-2018-01-01-pre/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-authorization-authorization-provideroperationscalls-2018-01-01-pre/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (2)

- `ProviderOperationsMetadataList` — `GET /providers/Microsoft.Authorization/providerOperations`: Gets provider operations metadata for all resource providers.
- `ProviderOperationsMetadataGet` — `GET /providers/Microsoft.Authorization/providerOperations/{resourceProviderNamespace}`: Gets provider operations metadata for the specified resource provider.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-authorization-authorization-provideroperationscalls-2018-01-01-pre/`.
