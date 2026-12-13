---
name: apisguru-apis-googleapis-com-drive-v3-openapi
description: Call the Google Drive API API (version v3, 50 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-drive-v3-openapi. Use when a task mentions Google Drive API or operations such as drive.about.get, drive.apps.list, drive.apps.get.
---

# Google Drive API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Drive API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-drive-v3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-drive-v3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.googleapis.com/drive/v3`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 50 shown)

- `drive.about.get` — `GET /about`: Gets information about the user, the user's Drive, and system capabilities.
- `drive.apps.list` — `GET /apps`: Lists a user's installed apps.
- `drive.apps.get` — `GET /apps/{appId}`: Gets a specific app.
- `drive.changes.list` — `GET /changes`: Lists the changes for a user or shared drive.
- `drive.changes.getStartPageToken` — `GET /changes/startPageToken`: Gets the starting pageToken for listing future changes.
- `drive.changes.watch` — `POST /changes/watch`: Subscribes to changes for a user.
- `drive.channels.stop` — `POST /channels/stop`: Stops watching resources through this channel.
- `drive.drives.list` — `GET /drives`: Lists the user's shared drives.
- `drive.drives.create` — `POST /drives`: Creates a shared drive.
- `drive.drives.get` — `GET /drives/{driveId}`: Gets a shared drive's metadata by ID.
- `drive.drives.delete` — `DELETE /drives/{driveId}`: Permanently deletes a shared drive for which the user is an organizer.
- `drive.drives.update` — `PATCH /drives/{driveId}`: Updates the metadate for a shared drive.
- `drive.drives.hide` — `POST /drives/{driveId}/hide`: Hides a shared drive from the default view.
- `drive.drives.unhide` — `POST /drives/{driveId}/unhide`: Restores a shared drive to the default view.
- `drive.files.list` — `GET /files`: Lists the user's files.
- `drive.files.create` — `POST /files`: Creates a new file.
- `drive.files.generateIds` — `GET /files/generateIds`: Generates a set of file IDs which can be provided in create or copy requests.
- `drive.files.emptyTrash` — `DELETE /files/trash`: Permanently deletes all of the user's trashed files.
- `drive.files.get` — `GET /files/{fileId}`: Gets a file's metadata or content by ID.
- `drive.files.delete` — `DELETE /files/{fileId}`: Permanently deletes a file owned by the user without moving it to the trash.
- `drive.files.update` — `PATCH /files/{fileId}`: Updates a file's metadata and/or content.
- `drive.comments.list` — `GET /files/{fileId}/comments`: Lists a file's comments.
- `drive.comments.create` — `POST /files/{fileId}/comments`: Creates a comment on a file.
- `drive.comments.get` — `GET /files/{fileId}/comments/{commentId}`: Gets a comment by ID.
- `drive.comments.delete` — `DELETE /files/{fileId}/comments/{commentId}`: Deletes a comment.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-drive-v3-openapi/`.
