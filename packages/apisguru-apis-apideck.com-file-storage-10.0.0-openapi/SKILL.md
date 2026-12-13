---
name: apisguru-apis-apideck-com-file-storage-10-0-0-openapi
description: Call the File storage API API (version 10.0.0, 33 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apideck.com-file-storage-10.0.0-openapi. Use when a task mentions File storage API or operations such as driveGroupsAll, driveGroupsAdd, driveGroupsOne.
---

# File storage API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the File storage API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apideck.com-file-storage-10.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apideck.com-file-storage-10.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://unify.apideck.com`.
4. Authentication: API key (`apiKey`).

## Operations (25 of 33 shown)

- `driveGroupsAll` — `GET /file-storage/drive-groups`: List DriveGroups
- `driveGroupsAdd` — `POST /file-storage/drive-groups`: Create DriveGroup
- `driveGroupsOne` — `GET /file-storage/drive-groups/{id}`: Get DriveGroup
- `driveGroupsDelete` — `DELETE /file-storage/drive-groups/{id}`: Delete DriveGroup
- `driveGroupsUpdate` — `PATCH /file-storage/drive-groups/{id}`: Update DriveGroup
- `drivesAll` — `GET /file-storage/drives`: List Drives
- `drivesAdd` — `POST /file-storage/drives`: Create Drive
- `drivesOne` — `GET /file-storage/drives/{id}`: Get Drive
- `drivesDelete` — `DELETE /file-storage/drives/{id}`: Delete Drive
- `drivesUpdate` — `PATCH /file-storage/drives/{id}`: Update Drive
- `filesAll` — `GET /file-storage/files`: List Files
- `filesUpload` — `POST /file-storage/files`: Upload file
- `filesSearch` — `POST /file-storage/files/search`: Search Files
- `filesOne` — `GET /file-storage/files/{id}`: Get File
- `filesDelete` — `DELETE /file-storage/files/{id}`: Delete File
- `filesUpdate` — `PATCH /file-storage/files/{id}`: Rename or move File
- `filesDownload` — `GET /file-storage/files/{id}/download`: Download File
- `filesExport` — `GET /file-storage/files/{id}/export`: Export File
- `foldersAdd` — `POST /file-storage/folders`: Create Folder
- `foldersOne` — `GET /file-storage/folders/{id}`: Get Folder
- `foldersDelete` — `DELETE /file-storage/folders/{id}`: Delete Folder
- `foldersUpdate` — `PATCH /file-storage/folders/{id}`: Rename or move Folder
- `foldersCopy` — `POST /file-storage/folders/{id}/copy`: Copy Folder
- `sharedLinksAll` — `GET /file-storage/shared-links`: List SharedLinks
- `sharedLinksAdd` — `POST /file-storage/shared-links`: Create Shared Link

## Verify

Run `bun test` inside `packages/apisguru-apis-apideck.com-file-storage-10.0.0-openapi/`.
