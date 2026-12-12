---
name: apisguru-apis-azure-com-recoveryservicesbackup-bms-2017-07-b8993
description: Call the RecoveryServicesBackupClient API (version 2017-07-01, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-recoveryservicesbackup-bms-2017-07-01-swagger. Use when a task mentions RecoveryServicesBackupClient or operations such as ProtectionIntentValidate, BackupStatusGet, FeatureSupportValidate.
---

# RecoveryServicesBackupClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the RecoveryServicesBackupClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-recoveryservicesbackup-bms-2017-07-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-recoveryservicesbackup-bms-2017-07-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (8)

- `ProtectionIntentValidate` — `POST /Subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/locations/{azureRegion}/backupPreValidateProtection`: It will validate followings 1. Vault capacity 2. VM is already protected 3. Any VM related…
- `BackupStatusGet` — `POST /Subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/locations/{azureRegion}/backupStatus`: Get the container backup status
- `FeatureSupportValidate` — `POST /Subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/locations/{azureRegion}/backupValidateFeatures`: It will validate if given feature with resource properties is supported in service
- `ProtectionIntentGet` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/backupProtectionIntent/{intentObjectName}`: Provides the details of the protection intent up item.
- `ProtectionIntentCreateOrUpdate` — `PUT /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/backupProtectionIntent/{intentObjectName}`: Create Intent for Enabling backup of an item.
- `ProtectionIntentDelete` — `DELETE /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/backupProtectionIntent/{intentObjectName}`: Used to remove intent from an item
- `BackupProtectionIntentList` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupProtectionIntents`: Provides a pageable list of all intents that are present within a vault.
- `BackupUsageSummariesList` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupUsageSummaries`: Fetches the backup management usage summaries of the vault.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-recoveryservicesbackup-bms-2017-07-01-swagger/`.
