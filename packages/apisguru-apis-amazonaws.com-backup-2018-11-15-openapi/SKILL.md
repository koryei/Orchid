---
name: apisguru-apis-amazonaws-com-backup-2018-11-15-openapi
description: Call the AWS Backup API (version 2018-11-15, 72 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-backup-2018-11-15-openapi. Use when a task mentions AWS Backup or operations such as CancelLegalHold, ListBackupPlans, CreateBackupPlan.
---

# AWS Backup

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Backup API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-backup-2018-11-15-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-backup-2018-11-15-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://backup.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 72 shown)

- `CancelLegalHold` — `DELETE /legal-holds/{legalHoldId}#cancelDescription`: This action removes the specified legal hold on a recovery point.
- `ListBackupPlans` — `GET /backup/plans/`: Returns a list of all active backup plans for an authenticated account.
- `CreateBackupPlan` — `PUT /backup/plans/`: Creates a backup plan using a backup plan name and backup rules.
- `ListBackupSelections` — `GET /backup/plans/{backupPlanId}/selections/`: Returns an array containing metadata of the resources associated with the target backup plan.
- `CreateBackupSelection` — `PUT /backup/plans/{backupPlanId}/selections/`: Creates a JSON document that specifies a set of resources to assign to a backup plan.
- `DescribeBackupVault` — `GET /backup-vaults/{backupVaultName}`: Returns metadata about a backup vault specified by its name.
- `CreateBackupVault` — `PUT /backup-vaults/{backupVaultName}`: Creates a logical container where backups are stored.
- `DeleteBackupVault` — `DELETE /backup-vaults/{backupVaultName}`: Deletes the backup vault identified by its name.
- `ListFrameworks` — `GET /audit/frameworks`: Returns a list of all frameworks for an Amazon Web Services account and Amazon Web Services Region.
- `CreateFramework` — `POST /audit/frameworks`: Creates a framework with one or more controls.
- `ListLegalHolds` — `GET /legal-holds/`: This action returns metadata about active and previous legal holds.
- `CreateLegalHold` — `POST /legal-holds/`: This action creates a legal hold on a recovery point (backup).
- `ListReportPlans` — `GET /audit/report-plans`: Returns a list of your report plans.
- `CreateReportPlan` — `POST /audit/report-plans`: Creates a report plan.
- `UpdateBackupPlan` — `POST /backup/plans/{backupPlanId}`: Updates an existing backup plan identified by its backupPlanId with the input document in JSON…
- `DeleteBackupPlan` — `DELETE /backup/plans/{backupPlanId}`: Deletes a backup plan.
- `GetBackupSelection` — `GET /backup/plans/{backupPlanId}/selections/{selectionId}`: Returns selection metadata and a document in JSON format that specifies a list of resources that…
- `DeleteBackupSelection` — `DELETE /backup/plans/{backupPlanId}/selections/{selectionId}`: Deletes the resource selection associated with a backup plan that is specified by the SelectionId .
- `GetBackupVaultAccessPolicy` — `GET /backup-vaults/{backupVaultName}/access-policy`: Returns the access policy document that is associated with the named backup vault.
- `PutBackupVaultAccessPolicy` — `PUT /backup-vaults/{backupVaultName}/access-policy`: Sets a resource-based policy that is used to manage access permissions on the target backup vault.
- `DeleteBackupVaultAccessPolicy` — `DELETE /backup-vaults/{backupVaultName}/access-policy`: Deletes the policy document that manages permissions on a backup vault.
- `PutBackupVaultLockConfiguration` — `PUT /backup-vaults/{backupVaultName}/vault-lock`: Applies Backup Vault Lock to a backup vault, preventing attempts to delete any recovery point…
- `DeleteBackupVaultLockConfiguration` — `DELETE /backup-vaults/{backupVaultName}/vault-lock`: Deletes Backup Vault Lock from a backup vault specified by a backup vault name.
- `GetBackupVaultNotifications` — `GET /backup-vaults/{backupVaultName}/notification-configuration`: Returns event notifications for the specified backup vault.
- `PutBackupVaultNotifications` — `PUT /backup-vaults/{backupVaultName}/notification-configuration`: Turns on notifications on a backup vault for the specified topic and events.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-backup-2018-11-15-openapi/`.
