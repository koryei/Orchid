---
name: apisguru-apis-googleapis-com-drive-v2-openapi
description: Call the Google Drive API API (version v2, 74 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-drive-v2-openapi. Use when a task mentions Google Drive API or operations such as drive.about.get, drive.apps.list, drive.apps.get.
---

# Google Drive API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Drive API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-drive-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-drive-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.googleapis.com/drive/v2`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 74 shown)

- `drive.about.get` — `GET /about`: Gets the information about the current user along with Drive API settings
- `drive.apps.list` — `GET /apps`: Lists a user's installed apps.
- `drive.apps.get` — `GET /apps/{appId}`: Gets a specific app.
- `drive.changes.list` — `GET /changes`: Lists the changes for a user or shared drive.
- `drive.changes.getStartPageToken` — `GET /changes/startPageToken`: Gets the starting pageToken for listing future changes.
- `drive.changes.watch` — `POST /changes/watch`: Subscribe to changes for a user.
- `drive.changes.get` — `GET /changes/{changeId}`: Deprecated: Use changes.getStartPageToken and changes.list to retrieve recent changes.
- `drive.channels.stop` — `POST /channels/stop`: Stops watching resources through this channel.
- `drive.drives.list` — `GET /drives`: Lists the user's shared drives.
- `drive.drives.insert` — `POST /drives`: Creates a new shared drive.
- `drive.drives.get` — `GET /drives/{driveId}`: Gets a shared drive's metadata by ID.
- `drive.drives.update` — `PUT /drives/{driveId}`: Updates the metadata for a shared drive.
- `drive.drives.delete` — `DELETE /drives/{driveId}`: Permanently deletes a shared drive for which the user is an organizer.
- `drive.drives.hide` — `POST /drives/{driveId}/hide`: Hides a shared drive from the default view.
- `drive.drives.unhide` — `POST /drives/{driveId}/unhide`: Restores a shared drive to the default view.
- `drive.files.list` — `GET /files`: Lists the user's files.
- `drive.files.insert` — `POST /files`: Inserts a new file.
- `drive.files.generateIds` — `GET /files/generateIds`: Generates a set of file IDs which can be provided in insert or copy requests.
- `drive.files.emptyTrash` — `DELETE /files/trash`: Permanently deletes all of the user's trashed files.
- `drive.files.get` — `GET /files/{fileId}`: Gets a file's metadata or content by ID.
- `drive.files.update` — `PUT /files/{fileId}`: Updates a file's metadata and/or content.
- `drive.files.delete` — `DELETE /files/{fileId}`: Permanently deletes a file owned by the user without moving it to the trash.
- `drive.files.patch` — `PATCH /files/{fileId}`: Updates a file's metadata and/or content.
- `drive.comments.list` — `GET /files/{fileId}/comments`: Lists a file's comments.
- `drive.comments.insert` — `POST /files/{fileId}/comments`: Creates a new comment on the given file.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-drive-v2-openapi/`.
