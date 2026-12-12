---
name: apisguru-apis-azure-com-keyvault-2018-02-14-preview-swagger
description: Call the KeyVaultManagementClient API (version 2018-02-14-preview, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-keyvault-2018-02-14-preview-swagger. Use when a task mentions KeyVaultManagementClient or operations such as VaultsCheckNameAvailability, VaultsListDeleted, VaultsGetDeleted.
---

# KeyVaultManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the KeyVaultManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-keyvault-2018-02-14-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-keyvault-2018-02-14-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (12)

- `VaultsCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/checkNameAvailability`: Checks that the vault name is valid and is not already in use.
- `VaultsListDeleted` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/deletedVaults`: Gets information about the deleted vaults in a subscription.
- `VaultsGetDeleted` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/locations/{location}/deletedVaults/{vaultName}`: Gets the deleted Azure key vault.
- `VaultsPurgeDeleted` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/locations/{location}/deletedVaults/{vaultName}/purge`: Permanently deletes the specified vault.
- `VaultsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/vaults`: The List operation gets information about the vaults associated with the subscription.
- `VaultsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults`: The List operation gets information about the vaults associated with the subscription and within…
- `VaultsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}`: Gets the specified Azure key vault.
- `VaultsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}`: Create or update a key vault in the specified subscription.
- `VaultsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}`: Deletes the specified Azure key vault.
- `VaultsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}`: Update a key vault in the specified subscription.
- `VaultsUpdateAccessPolicy` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/accessPolicies/{operationKind}`: Update access policies in a key vault in the specified subscription.
- `VaultsList` — `GET /subscriptions/{subscriptionId}/resources`: The List operation gets information about the vaults associated with the subscription.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-keyvault-2018-02-14-preview-swagger/`.
