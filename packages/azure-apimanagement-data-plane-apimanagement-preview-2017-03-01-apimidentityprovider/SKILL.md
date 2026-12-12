---
name: azure-apimanagement-data-plane-apimanagement-preview-2017-3f493
description: Call the ApiManagementClient API (version 2017-03-01, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimidentityprovider. Use when a task mentions ApiManagementClient or operations such as IdentityProviderList, IdentityProviderGet, IdentityProviderCreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimidentityprovider/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimidentityprovider/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `{apimBaseUrl}`.
4. Authentication: API key (`apimkey`).

## Operations (5)

- `IdentityProviderList` — `GET /identityProviders`: Lists a collection of Identity Provider configured in the specified service instance.
- `IdentityProviderGet` — `GET /identityProviders/{identityProviderName}`: Gets the configuration details of the identity Provider configured in specified service instance.
- `IdentityProviderCreateOrUpdate` — `PUT /identityProviders/{identityProviderName}`: Creates or Updates the IdentityProvider configuration.
- `IdentityProviderDelete` — `DELETE /identityProviders/{identityProviderName}`: Deletes the specified identity provider configuration.
- `IdentityProviderUpdate` — `PATCH /identityProviders/{identityProviderName}`: Updates an existing IdentityProvider configuration.

## Verify

Run `bun test` inside `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimidentityprovider/`.
