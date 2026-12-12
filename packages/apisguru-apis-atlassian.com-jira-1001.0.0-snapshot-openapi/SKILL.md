---
name: apisguru-apis-atlassian-com-jira-1001-0-0-snapshot-openapi
description: Call the The Jira Cloud platform REST API API (version 1001.0.0-SNAPSHOT, 499 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-atlassian.com-jira-1001.0.0-snapshot-openapi. Use when a task mentions The Jira Cloud platform REST API or operations such as getBanner, setBanner, updateMultipleCustomFieldValues.
---

# The Jira Cloud platform REST API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the The Jira Cloud platform REST API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-atlassian.com-jira-1001.0.0-snapshot-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-atlassian.com-jira-1001.0.0-snapshot-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://your-domain.atlassian.net`.
4. Authentication: OAuth 2.0 (`OAuth2`), HTTP Basic (`basicAuth`).

## Operations (25 of 499 shown)

- `getBanner` — `GET /rest/api/3/announcementBanner`: Get announcement banner configuration
- `setBanner` — `PUT /rest/api/3/announcementBanner`: Update announcement banner configuration
- `updateMultipleCustomFieldValues` — `POST /rest/api/3/app/field/value`: Update custom fields
- `getCustomFieldConfiguration` — `GET /rest/api/3/app/field/{fieldIdOrKey}/context/configuration`: Get custom field configurations
- `updateCustomFieldConfiguration` — `PUT /rest/api/3/app/field/{fieldIdOrKey}/context/configuration`: Update custom field configurations
- `updateCustomFieldValue` — `PUT /rest/api/3/app/field/{fieldIdOrKey}/value`: Update custom field value
- `getApplicationProperty` — `GET /rest/api/3/application-properties`: Get application property
- `getAdvancedSettings` — `GET /rest/api/3/application-properties/advanced-settings`: Get advanced settings
- `setApplicationProperty` — `PUT /rest/api/3/application-properties/{id}`: Set application property
- `getAllApplicationRoles` — `GET /rest/api/3/applicationrole`: Get all application roles
- `getApplicationRole` — `GET /rest/api/3/applicationrole/{key}`: Get application role
- `getAttachmentContent` — `GET /rest/api/3/attachment/content/{id}`: Get attachment content
- `getAttachmentMeta` — `GET /rest/api/3/attachment/meta`: Get Jira attachment settings
- `getAttachmentThumbnail` — `GET /rest/api/3/attachment/thumbnail/{id}`: Get attachment thumbnail
- `getAttachment` — `GET /rest/api/3/attachment/{id}`: Get attachment metadata
- `removeAttachment` — `DELETE /rest/api/3/attachment/{id}`: Delete attachment
- `expandAttachmentForHumans` — `GET /rest/api/3/attachment/{id}/expand/human`: Get all metadata for an expanded attachment
- `expandAttachmentForMachines` — `GET /rest/api/3/attachment/{id}/expand/raw`: Get contents metadata for an expanded attachment
- `getAuditRecords` — `GET /rest/api/3/auditing/record`: Get audit records
- `getAllSystemAvatars` — `GET /rest/api/3/avatar/{type}/system`: Get system avatars by type
- `getCommentsByIds` — `POST /rest/api/3/comment/list`: Get comments by IDs
- `getCommentPropertyKeys` — `GET /rest/api/3/comment/{commentId}/properties`: Get comment property keys
- `getCommentProperty` — `GET /rest/api/3/comment/{commentId}/properties/{propertyKey}`: Get comment property
- `setCommentProperty` — `PUT /rest/api/3/comment/{commentId}/properties/{propertyKey}`: Set comment property
- `deleteCommentProperty` — `DELETE /rest/api/3/comment/{commentId}/properties/{propertyKey}`: Delete comment property

## Verify

Run `bun test` inside `packages/apisguru-apis-atlassian.com-jira-1001.0.0-snapshot-openapi/`.
