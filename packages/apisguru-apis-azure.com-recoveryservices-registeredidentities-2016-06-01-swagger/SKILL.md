---
name: apisguru-apis-azure-com-recoveryservices-registeredidentit-c0a73
description: Call the RecoveryServicesClient API (version 2016-06-01, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-recoveryservices-registeredidentities-2016-06-01-swagger. Use when a task mentions RecoveryServicesClient or operations such as VaultCertificatesCreate, RegisteredIdentitiesDelete.
---

# RecoveryServicesClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the RecoveryServicesClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-recoveryservices-registeredidentities-2016-06-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-recoveryservices-registeredidentities-2016-06-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (2)

- `VaultCertificatesCreate` — `PUT /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/certificates/{certificateName}`: Uploads a certificate for a resource.
- `RegisteredIdentitiesDelete` — `DELETE /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/registeredIdentities/{identityName}`: Unregisters the given container from your Recovery Services vault.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-recoveryservices-registeredidentities-2016-06-01-swagger/`.
