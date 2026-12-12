---
name: apisguru-apis-jira-local-1-0-0-swagger
description: Call the JIRA 7.6.1 API (version 1.0.0, 324 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-jira.local-1.0.0-swagger. Use when a task mentions JIRA 7.6.1 or operations such as GET /api/2/application-properties, getAdvancedSettings, setPropertyViaRestfulTable.
---

# JIRA 7.6.1

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the JIRA 7.6.1 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-jira.local-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-jira.local-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://jira.local:8080/jira/rest`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 324 shown)

- `GET /api/2/application-properties`: Returns an application property.
- `getAdvancedSettings` — `GET /api/2/application-properties/advanced-settings`: Returns the properties that are displayed on the "General Configuration Advanced Settings" page.
- `setPropertyViaRestfulTable` — `PUT /api/2/application-properties/{id}`: Modify an application property via PUT.
- `getAll` — `GET /api/2/applicationrole`: Returns all ApplicationRoles in the system.
- `putBulk` — `PUT /api/2/applicationrole`: Updates the ApplicationRoles with the passed data if the version hash is the same as the server.
- `get` — `GET /api/2/applicationrole/{key}`: Returns the ApplicationRole with passed key if it exists.
- `put` — `PUT /api/2/applicationrole/{key}`: Updates the ApplicationRole with the passed data.
- `getAttachmentMeta` — `GET /api/2/attachment/meta`: Returns the meta information for an attachments, specifically if they are enabled and the maximum…
- `getAttachment` — `GET /api/2/attachment/{id}`: Returns the meta-data for an attachment, including the URI of the actual attached file.
- `removeAttachment` — `DELETE /api/2/attachment/{id}`: Remove an attachment from an issue.
- `expandForHumans` — `GET /api/2/attachment/{id}/expand/human`: Tries to expand an attachment.
- `expandForMachines` — `GET /api/2/attachment/{id}/expand/raw`: Tries to expand an attachment.
- `getRecords` — `GET /api/2/auditing/record`: Returns auditing records filtered using provided parameters
- `addRecord` — `POST /api/2/auditing/record`: Store a record in Audit Log
- `getAllSystemAvatars` — `GET /api/2/avatar/{type}/system`: Returns all system avatars of the given type.
- `storeTemporaryAvatar` — `POST /api/2/avatar/{type}/temporary`: Creates temporary avatar
- `POST /api/2/avatar/{type}/temporaryCrop`: Updates the cropping instructions of the temporary avatar.
- `approveUpgrade` — `POST /api/2/cluster/zdu/approve`
- `cancelUpgrade` — `POST /api/2/cluster/zdu/cancel`
- `acknowledgeErrors` — `POST /api/2/cluster/zdu/retryUpgrade`
- `setReadyToUpgrade` — `POST /api/2/cluster/zdu/start`
- `getState` — `GET /api/2/cluster/zdu/state`
- `GET /api/2/comment/{commentId}/properties`: Returns the keys of all properties for the comment identified by the key or by the id.
- `GET /api/2/comment/{commentId}/properties/{propertyKey}`: Returns the value of the property with a given key from the comment identified by the key or by…
- `PUT /api/2/comment/{commentId}/properties/{propertyKey}`: Sets the value of the specified comment's property.

## Verify

Run `bun test` inside `packages/apisguru-apis-jira.local-1.0.0-swagger/`.
