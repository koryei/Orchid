---
name: apisguru-apis-azure-com-keyvault-2015-06-01-swagger
description: Call the KeyVaultManagementClient API (version 2015-06-01, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-keyvault-2015-06-01-swagger. Use when a task mentions KeyVaultManagementClient or operations such as VaultsListByResourceGroup, VaultsGet, VaultsCreateOrUpdate.
---

# KeyVaultManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the KeyVaultManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-keyvault-2015-06-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-keyvault-2015-06-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (5)

- `VaultsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults`: The List operation gets information about the vaults associated with the subscription and within…
- `VaultsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}`: Gets the specified Azure key vault.
- `VaultsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}`: Create or update a key vault in the specified subscription.
- `VaultsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}`: Deletes the specified Azure key vault.
- `VaultsList` — `GET /subscriptions/{subscriptionId}/resources`: The List operation gets information about the vaults associated with the subscription.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-keyvault-2015-06-01-swagger/`.
