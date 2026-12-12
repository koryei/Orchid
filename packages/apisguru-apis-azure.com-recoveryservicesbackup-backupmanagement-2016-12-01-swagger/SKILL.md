---
name: apisguru-apis-azure-com-recoveryservicesbackup-backupmanag-5fe76
description: Call the RecoveryServicesBackupClient API (version 2016-12-01, 38 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-recoveryservicesbackup-backupmanagement-2016-12-01-swagger. Use when a task mentions RecoveryServicesBackupClient or operations such as BackupEnginesList, BackupEnginesGet, ProtectionContainerRefreshOperationResultsGet.
---

# RecoveryServicesBackupClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the RecoveryServicesBackupClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-recoveryservicesbackup-backupmanagement-2016-12-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-recoveryservicesbackup-backupmanagement-2016-12-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 38 shown)

- `BackupEnginesList` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupEngines`: Backup management servers registered to Recovery Services Vault.
- `BackupEnginesGet` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupEngines/{backupEngineName}`: Returns backup management server registered to Recovery Services Vault.
- `ProtectionContainerRefreshOperationResultsGet` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/operationResults/{operationId}`: Provides the result of the refresh operation triggered by the BeginRefresh operation.
- `ProtectionContainersGet` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}`: Gets details of the specific container registered to your Recovery Services Vault.
- `ProtectionContainerOperationResultsGet` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/operationResults/{operationId}`: Fetches the result of any operation on the container.
- `ProtectedItemsGet` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}`: Provides the details of the backed up item.
- `ProtectedItemsCreateOrUpdate` — `PUT /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}`: Enables backup of an item or to modifies the backup policy information of an already backed up item.
- `ProtectedItemsDelete` — `DELETE /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}`: Used to disable backup of an item within a container.
- `BackupsTrigger` — `POST /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}/backup`: Triggers backup for specified backed up item.
- `ProtectedItemOperationResultsGet` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}/operationResults/{operationId}`: Fetches the result of any operation on the backup item.
- `ProtectedItemOperationStatusesGet` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}/operationsStatus/{operationId}`: Fetches the status of an operation such as triggering a backup, restore.
- `RecoveryPointsList` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}/recoveryPoints`: Lists the backup copies for the backed up item.
- `RecoveryPointsGet` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}/recoveryPoints/{recoveryPointId}`: Provides the information of the backed up data identified using RecoveryPointID.
- `ItemLevelRecoveryConnectionsProvision` — `POST /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}/recoveryPoints/{recoveryPointId}/provisionInstantItemRecovery`: Provisions a script which invokes an iSCSI connection to the backup data.
- `RestoresTrigger` — `POST /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}/recoveryPoints/{recoveryPointId}/restore`: Restores the specified backed up data.
- `ItemLevelRecoveryConnectionsRevoke` — `POST /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}/recoveryPoints/{recoveryPointId}/revokeInstantItemRecovery`: Revokes an iSCSI connection which can be used to download a script.
- `ProtectionContainersRefresh` — `POST /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/refreshContainers`: Discovers all the containers in the subscription that can be backed up to Recovery Services Vault.
- `ExportJobsOperationResultsGet` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupJobs/operationResults/{operationId}`: Gets the operation result of operation triggered by Export Jobs API.
- `JobCancellationsTrigger` — `POST /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupJobs/{jobName}/cancel`: Cancels a job.
- `JobOperationResultsGet` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupJobs/{jobName}/operationResults/{operationId}`: Fetches the result of any operation.
- `JobsExport` — `POST /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupJobsExport`: Triggers export of jobs specified by filters and returns an OperationID to track.
- `BackupOperationResultsGet` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupOperationResults/{operationId}`: Provides the status of the delete operations such as deleting backed up item.
- `BackupOperationStatusesGet` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupOperations/{operationId}`: Fetches the status of an operation such as triggering a backup, restore.
- `BackupPoliciesList` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupPolicies`: Lists of backup policies associated with Recovery Services Vault.
- `ProtectionPoliciesGet` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupPolicies/{policyName}`: Provides the details of the backup policies associated to Recovery Services Vault.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-recoveryservicesbackup-backupmanagement-2016-12-01-swagger/`.
