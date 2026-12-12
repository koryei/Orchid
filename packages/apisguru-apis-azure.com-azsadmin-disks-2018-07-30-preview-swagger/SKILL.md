---
name: apisguru-apis-azure-com-azsadmin-disks-2018-07-30-preview-639f1
description: Call the ComputeDiskAdminManagementClient API (version 2018-07-30-preview, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-disks-2018-07-30-preview-swagger. Use when a task mentions ComputeDiskAdminManagementClient or operations such as DisksList, DisksGet.
---

# ComputeDiskAdminManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ComputeDiskAdminManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-disks-2018-07-30-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-disks-2018-07-30-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://adminmanagement.local.azurestack.external`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (2)

- `DisksList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/disks`: Returns a list of disks.
- `DisksGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/disks/{DiskId}`: Returns the disk.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-disks-2018-07-30-preview-swagger/`.
