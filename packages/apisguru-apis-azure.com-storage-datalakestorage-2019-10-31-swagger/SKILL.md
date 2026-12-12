---
name: apisguru-apis-azure-com-storage-datalakestorage-2019-10-31-f1b31
description: Call the Azure Data Lake Storage API (version 2019-10-31, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-storage-datalakestorage-2019-10-31-swagger. Use when a task mentions Azure Data Lake Storage or operations such as FilesystemList, PathList, FilesystemCreate.
---

# Azure Data Lake Storage

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Data Lake Storage API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-storage-datalakestorage-2019-10-31-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-storage-datalakestorage-2019-10-31-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (12)

- `FilesystemList` — `GET /`: List Filesystems
- `PathList` — `GET /{filesystem}`: List Paths
- `FilesystemCreate` — `PUT /{filesystem}`: Create Filesystem
- `FilesystemDelete` — `DELETE /{filesystem}`: Delete Filesystem
- `FilesystemSetProperties` — `PATCH /{filesystem}`: Set Filesystem Properties
- `FilesystemGetProperties` — `HEAD /{filesystem}`: Get Filesystem Properties.
- `PathRead` — `GET /{filesystem}/{path}`: Read File
- `PathCreate` — `PUT /{filesystem}/{path}`: Create File Create Directory Rename File Rename Directory
- `PathLease` — `POST /{filesystem}/{path}`: Lease Path
- `PathDelete` — `DELETE /{filesystem}/{path}`: Delete File Delete Directory
- `PathUpdate` — `PATCH /{filesystem}/{path}`: Append Data Flush Data Set Properties Set Access Control
- `PathGetProperties` — `HEAD /{filesystem}/{path}`: Get Properties Get Status Get Access Control List Check Access

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-storage-datalakestorage-2019-10-31-swagger/`.
