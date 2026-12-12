---
name: apisguru-apis-azure-com-keyvault-secrets-2018-02-14-previe-95c6f
description: Call the KeyVaultManagementClient API (version 2018-02-14-preview, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-keyvault-secrets-2018-02-14-preview-swagger. Use when a task mentions KeyVaultManagementClient or operations such as SecretsList, SecretsGet, SecretsCreateOrUpdate.
---

# KeyVaultManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the KeyVaultManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-keyvault-secrets-2018-02-14-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-keyvault-secrets-2018-02-14-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `SecretsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/secrets`: The List operation gets information about the secrets in a vault.
- `SecretsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/secrets/{secretName}`: Gets the specified secret.
- `SecretsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/secrets/{secretName}`: Create or update a secret in a key vault in the specified subscription.
- `SecretsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/secrets/{secretName}`: Update a secret in the specified subscription.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-keyvault-secrets-2018-02-14-preview-swagger/`.
