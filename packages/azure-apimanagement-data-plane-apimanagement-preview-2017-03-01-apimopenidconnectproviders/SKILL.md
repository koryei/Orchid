---
name: azure-apimanagement-data-plane-apimanagement-preview-2017-1e35e
description: Call the ApiManagementClient API (version 2017-03-01, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimopenidconnectproviders. Use when a task mentions ApiManagementClient or operations such as OpenIdConnectProviderList, OpenIdConnectProviderGet, OpenIdConnectProviderCreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimopenidconnectproviders/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimopenidconnectproviders/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `{apimBaseUrl}`.
4. Authentication: API key (`apimkey`).

## Operations (5)

- `OpenIdConnectProviderList` — `GET /openidConnectProviders`: Lists all OpenID Connect Providers.
- `OpenIdConnectProviderGet` — `GET /openidConnectProviders/{opid}`: Gets specific OpenID Connect Provider.
- `OpenIdConnectProviderCreateOrUpdate` — `PUT /openidConnectProviders/{opid}`: Creates or updates the OpenID Connect Provider.
- `OpenIdConnectProviderDelete` — `DELETE /openidConnectProviders/{opid}`: Deletes specific OpenID Connect Provider of the API Management service instance.
- `OpenIdConnectProviderUpdate` — `PATCH /openidConnectProviders/{opid}`: Updates the specific OpenID Connect Provider.

## Verify

Run `bun test` inside `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimopenidconnectproviders/`.
