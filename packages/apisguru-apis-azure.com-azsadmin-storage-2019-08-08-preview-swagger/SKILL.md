---
name: apisguru-apis-azure-com-azsadmin-storage-2019-08-08-previe-11648
description: Call the StorageManagementClient API (version 2019-08-08-preview, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-storage-2019-08-08-preview-swagger. Use when a task mentions StorageManagementClient or operations such as OperationsList.
---

# StorageManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the StorageManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-storage-2019-08-08-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-storage-2019-08-08-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://adminmanagement.local.azurestack.external`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (1)

- `OperationsList` — `GET /providers/Microsoft.Storage.Admin/operations`: Get the list of support rest operations.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-storage-2019-08-08-preview-swagger/`.
