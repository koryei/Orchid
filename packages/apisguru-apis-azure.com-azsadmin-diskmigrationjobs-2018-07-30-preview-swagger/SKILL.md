---
name: apisguru-apis-azure-com-azsadmin-diskmigrationjobs-2018-07-0a89f
description: Call the ComputeDiskAdminManagementClient API (version 2018-07-30-preview, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-diskmigrationjobs-2018-07-30-preview-swagger. Use when a task mentions ComputeDiskAdminManagementClient or operations such as DiskMigrationJobsList, DiskMigrationJobsGet, DiskMigrationJobsCreate.
---

# ComputeDiskAdminManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ComputeDiskAdminManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-diskmigrationjobs-2018-07-30-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-diskmigrationjobs-2018-07-30-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://adminmanagement.local.azurestack.external`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `DiskMigrationJobsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/diskmigrationjobs`: Returns a list of disk migration jobs.
- `DiskMigrationJobsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/diskmigrationjobs/{migrationId}`: Returns the requested disk migration job.
- `DiskMigrationJobsCreate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/diskmigrationjobs/{migrationId}`: Create a disk migration job.
- `DiskMigrationJobsCancel` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/diskmigrationjobs/{migrationId}/Cancel`: Cancel a disk migration job.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-diskmigrationjobs-2018-07-30-preview-swagger/`.
