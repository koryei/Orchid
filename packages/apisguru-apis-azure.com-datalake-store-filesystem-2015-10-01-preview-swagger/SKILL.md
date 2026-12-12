---
name: apisguru-apis-azure-com-datalake-store-filesystem-2015-10-bc4c7
description: Call the DataLakeStoreFileSystemManagementClient API (version 2015-10-01-preview, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-datalake-store-filesystem-2015-10-01-preview-swagger. Use when a task mentions DataLakeStoreFileSystemManagementClient or operations such as FileSystemSetFileExpiry, FileSystemConcurrentAppend, FileSystemCheckAccess.
---

# DataLakeStoreFileSystemManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DataLakeStoreFileSystemManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-datalake-store-filesystem-2015-10-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-datalake-store-filesystem-2015-10-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `FileSystemSetFileExpiry` — `PUT /WebHdfsExt/{filePath}`: Sets or removes the expiration time on the specified file.
- `FileSystemConcurrentAppend` — `POST /WebHdfsExt/{filePath}`: Appends to the specified file.
- `FileSystemCheckAccess` — `GET /webhdfs/v1/{path}`: Checks if the specified access is available at the given path.
- `FileSystemMkdirs` — `PUT /webhdfs/v1/{path}`: Creates a directory.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-datalake-store-filesystem-2015-10-01-preview-swagger/`.
