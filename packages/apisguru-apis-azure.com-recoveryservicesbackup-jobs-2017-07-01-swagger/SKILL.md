---
name: apisguru-apis-azure-com-recoveryservicesbackup-jobs-2017-0-a0d75
description: Call the RecoveryServicesBackupClient API (version 2017-07-01, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-recoveryservicesbackup-jobs-2017-07-01-swagger. Use when a task mentions RecoveryServicesBackupClient or operations such as BackupJobsList, JobDetailsGet.
---

# RecoveryServicesBackupClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the RecoveryServicesBackupClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-recoveryservicesbackup-jobs-2017-07-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-recoveryservicesbackup-jobs-2017-07-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (2)

- `BackupJobsList` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupJobs`: Provides a pageable list of jobs.
- `JobDetailsGet` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupJobs/{jobName}`: Gets exteded information associated with the job.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-recoveryservicesbackup-jobs-2017-07-01-swagger/`.
