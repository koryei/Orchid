---
name: apisguru-apis-xero-com-xero-files-2-9-4-openapi
description: Call the Xero Files API API (version 2.9.4, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-xero.com-xerofiles-2.9.4-openapi. Use when a task mentions Xero Files API or operations such as getAssociationsByObject, getFiles, uploadFile.
---

# Xero Files API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Xero Files API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-xero.com-xero_files-2.9.4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-xero.com-xero_files-2.9.4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.xero.com/files.xro/1.0/`.
4. Authentication: OAuth 2.0 (`OAuth2`).

## Operations (16)

- `getAssociationsByObject` — `GET /Associations/{ObjectId}`: Retrieves an association object using a unique object ID
- `getFiles` — `GET /Files`: Retrieves files
- `uploadFile` — `POST /Files`: Uploads a File
- `getFile` — `GET /Files/{FileId}`: Retrieves a file by a unique file ID
- `updateFile` — `PUT /Files/{FileId}`: Update a file
- `deleteFile` — `DELETE /Files/{FileId}`: Deletes a specific file
- `getFileAssociations` — `GET /Files/{FileId}/Associations`: Retrieves a specific file associations
- `createFileAssociation` — `POST /Files/{FileId}/Associations`: Creates a new file association
- `deleteFileAssociation` — `DELETE /Files/{FileId}/Associations/{ObjectId}`: Deletes an existing file association
- `getFileContent` — `GET /Files/{FileId}/Content`: Retrieves the content of a specific file
- `getFolders` — `GET /Folders`: Retrieves folders
- `createFolder` — `POST /Folders`: Creates a new folder
- `getFolder` — `GET /Folders/{FolderId}`: Retrieves specific folder by using a unique folder ID
- `updateFolder` — `PUT /Folders/{FolderId}`: Updates an existing folder
- `deleteFolder` — `DELETE /Folders/{FolderId}`: Deletes a folder
- `getInbox` — `GET /Inbox`: Retrieves inbox folder

## Verify

Run `bun test` inside `packages/apisguru-apis-xero.com-xero_files-2.9.4-openapi/`.
