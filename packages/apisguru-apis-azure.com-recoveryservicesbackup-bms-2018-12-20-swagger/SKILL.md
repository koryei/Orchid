---
name: apisguru-apis-azure-com-recoveryservicesbackup-bms-2018-12-d0c7c
description: Call the RecoveryServicesBackupClient API (version 2018-12-20, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-recoveryservicesbackup-bms-2018-12-20-swagger. Use when a task mentions RecoveryServicesBackupClient or operations such as AadPropertiesGet, CrossRegionRestoreTrigger, BackupCrrJobDetailsGet.
---

# RecoveryServicesBackupClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the RecoveryServicesBackupClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-recoveryservicesbackup-bms-2018-12-20-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-recoveryservicesbackup-bms-2018-12-20-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (9)

- `AadPropertiesGet` — `GET /Subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/locations/{azureRegion}/backupAadProperties/default`: Fetches the AAD properties from target region BCM stamp.
- `CrossRegionRestoreTrigger` — `POST /Subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/locations/{azureRegion}/backupCrossRegionRestore`: Restores the specified backed up data in a different region as compared to where the data is…
- `BackupCrrJobDetailsGet` — `POST /Subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/locations/{azureRegion}/backupCrrJob`: Get CRR job details from target region.
- `BackupCrrJobsList` — `POST /Subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/locations/{azureRegion}/backupCrrJobs`: Gets the list of CRR jobs from the target region.
- `CrrOperationResultsGet` — `GET /Subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/locations/{azureRegion}/backupCrrOperationResults/{operationId}`
- `CrrOperationStatusGet` — `GET /Subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/locations/{azureRegion}/backupCrrOperationsStatus/{operationId}`
- `RecoveryPointsCrrList` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}/recoveryPoints/`: Lists the backup copies for the backed up item.
- `RecoveryPointsGetAccessToken` — `POST /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}/recoveryPoints/{recoveryPointId}/accessToken`: Returns the Access token for communication between BMS and Protection service
- `BackupProtectedItemsCrrList` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupProtectedItems/`: Provides a pageable list of all items that are backed up within a vault.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-recoveryservicesbackup-bms-2018-12-20-swagger/`.
