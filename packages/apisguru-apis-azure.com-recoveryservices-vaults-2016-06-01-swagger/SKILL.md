---
name: apisguru-apis-azure-com-recoveryservices-vaults-2016-06-01-c6cb7
description: Call the RecoveryServicesClient API (version 2016-06-01, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-recoveryservices-vaults-2016-06-01-swagger. Use when a task mentions RecoveryServicesClient or operations such as OperationsList, VaultsListBySubscriptionId, RecoveryServicesCheckNameAvailability.
---

# RecoveryServicesClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the RecoveryServicesClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-recoveryservices-vaults-2016-06-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-recoveryservices-vaults-2016-06-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (11)

- `OperationsList` — `GET /providers/Microsoft.RecoveryServices/operations`: Returns the list of available operations.
- `VaultsListBySubscriptionId` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/vaults`: Fetches all the resources of the specified type in the subscription.
- `RecoveryServicesCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/locations/{location}/checkNameAvailability`: API to check for resource name availability. A name is available if no other resource exists that…
- `VaultsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults`: Retrieve a list of Vaults.
- `VaultsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}`: Get the Vault details.
- `VaultsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}`: Creates or updates a Recovery Services vault.
- `VaultsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}`: Deletes a vault.
- `VaultsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}`: Updates the vault.
- `VaultExtendedInfoGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/extendedInformation/vaultExtendedInfo`: Get the vault extended info.
- `VaultExtendedInfoCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/extendedInformation/vaultExtendedInfo`: Create vault extended info.
- `VaultExtendedInfoUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/extendedInformation/vaultExtendedInfo`: Update vault extended info.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-recoveryservices-vaults-2016-06-01-swagger/`.
