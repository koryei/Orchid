---
name: apisguru-apis-hubapi-com-files-v3-openapi
description: Call the Files Files API (version v3, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-hubapi.com-files-v3-openapi. Use when a task mentions Files Files or operations such as post-/files/v3/filesupload, post-/files/v3/files/import-from-url/asyncimportFromUrl, get-/files/v3/files/import-from-url/async/tasks/{taskId}/statuscheckImport.
---

# Files Files

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Files Files API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-hubapi.com-files-v3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-hubapi.com-files-v3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.hubapi.com`.
4. Authentication: OAuth 2.0 (`oauth2legacy`), API key (`privateappslegacy`).

## Operations (19)

- `post-/files/v3/filesupload` — `POST /files/v3/files`: Upload file
- `post-/files/v3/files/import-from-url/asyncimportFromUrl` — `POST /files/v3/files/import-from-url/async`: Import a file from a URL into the file manager.
- `get-/files/v3/files/import-from-url/async/tasks/{taskId}/statuscheckImport` — `GET /files/v3/files/import-from-url/async/tasks/{taskId}/status`: Check import status.
- `get-/files/v3/files/searchdoSearch` — `GET /files/v3/files/search`: Search files
- `get-/files/v3/files/stat/{path}getMetadata` — `GET /files/v3/files/stat/{path}`
- `get-/files/v3/files/{fileId}getById` — `GET /files/v3/files/{fileId}`: Get file.
- `put-/files/v3/files/{fileId}replace` — `PUT /files/v3/files/{fileId}`: Replace file.
- `delete-/files/v3/files/{fileId}archive` — `DELETE /files/v3/files/{fileId}`: Delete file
- `patch-/files/v3/files/{fileId}updateProperties` — `PATCH /files/v3/files/{fileId}`: update file properties
- `delete-/files/v3/files/{fileId}/gdpr-deletearchiveGDPR` — `DELETE /files/v3/files/{fileId}/gdpr-delete`: GDPR delete
- `get-/files/v3/files/{fileId}/signed-urlgetSignedUrl` — `GET /files/v3/files/{fileId}/signed-url`: Get signed URL to access private file.
- `post-/files/v3/folderscreate` — `POST /files/v3/folders`: Create folder.
- `get-/files/v3/folders/searchdoSearch` — `GET /files/v3/folders/search`: Search folders
- `post-/files/v3/folders/update/asyncupdateProperties` — `POST /files/v3/folders/update/async`: Update folder properties
- `get-/files/v3/folders/update/async/tasks/{taskId}/statuscheckUpdateStatus` — `GET /files/v3/folders/update/async/tasks/{taskId}/status`: Check folder update status.
- `get-/files/v3/folders/{folderId}getById` — `GET /files/v3/folders/{folderId}`: Get folder
- `delete-/files/v3/folders/{folderId}archive` — `DELETE /files/v3/folders/{folderId}`: Delete folder.
- `get-/files/v3/folders/{folderPath}getByPath` — `GET /files/v3/folders/{folderPath}`: Get folder.
- `delete-/files/v3/folders/{folderPath}archiveByPath` — `DELETE /files/v3/folders/{folderPath}`: Delete folder.

## Verify

Run `bun test` inside `packages/apisguru-apis-hubapi.com-files-v3-openapi/`.
