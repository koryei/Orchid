---
name: apisguru-apis-amazonaws-com-workdocs-2016-05-01-openapi
description: Call the Amazon WorkDocs API (version 2016-05-01, 44 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-workdocs-2016-05-01-openapi. Use when a task mentions Amazon WorkDocs or operations such as GetDocumentVersion, AbortDocumentVersionUpload, UpdateDocumentVersion.
---

# Amazon WorkDocs

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon WorkDocs API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-workdocs-2016-05-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-workdocs-2016-05-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://workdocs.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 44 shown)

- `GetDocumentVersion` — `GET /api/v1/documents/{DocumentId}/versions/{VersionId}`: Retrieves version metadata for the specified document.
- `AbortDocumentVersionUpload` — `DELETE /api/v1/documents/{DocumentId}/versions/{VersionId}`: Aborts the upload of the specified document version that was previously initiated by…
- `UpdateDocumentVersion` — `PATCH /api/v1/documents/{DocumentId}/versions/{VersionId}`: Changes the status of the document version to ACTIVE.
- `ActivateUser` — `POST /api/v1/users/{UserId}/activation`: Activates the specified user.
- `DeactivateUser` — `DELETE /api/v1/users/{UserId}/activation`: Deactivates the specified user, which revokes the user's access to Amazon WorkDocs.
- `DescribeResourcePermissions` — `GET /api/v1/resources/{ResourceId}/permissions`: Describes the permissions of a specified resource.
- `AddResourcePermissions` — `POST /api/v1/resources/{ResourceId}/permissions`: Creates a set of permissions for the specified folder or document.
- `RemoveAllResourcePermissions` — `DELETE /api/v1/resources/{ResourceId}/permissions`: Removes all the permissions from the specified resource.
- `CreateComment` — `POST /api/v1/documents/{DocumentId}/versions/{VersionId}/comment`: Adds a new comment to the specified document version.
- `CreateCustomMetadata` — `PUT /api/v1/resources/{ResourceId}/customMetadata`: Adds one or more custom properties to the specified resource (a folder, document, or version).
- `DeleteCustomMetadata` — `DELETE /api/v1/resources/{ResourceId}/customMetadata`: Deletes custom metadata from the specified resource.
- `CreateFolder` — `POST /api/v1/folders`: Creates a folder with the specified name and parent folder.
- `CreateLabels` — `PUT /api/v1/resources/{ResourceId}/labels`: Adds the specified list of labels to the given resource (a document or folder)
- `DeleteLabels` — `DELETE /api/v1/resources/{ResourceId}/labels`: Deletes the specified list of labels from a resource.
- `DescribeNotificationSubscriptions` — `GET /api/v1/organizations/{OrganizationId}/subscriptions`: Lists the specified notification subscriptions.
- `CreateNotificationSubscription` — `POST /api/v1/organizations/{OrganizationId}/subscriptions`: Configure Amazon WorkDocs to use Amazon SNS notifications.
- `DescribeUsers` — `GET /api/v1/users`: Describes the specified users.
- `CreateUser` — `POST /api/v1/users`: Creates a user in a Simple AD or Microsoft AD directory.
- `DeleteComment` — `DELETE /api/v1/documents/{DocumentId}/versions/{VersionId}/comment/{CommentId}`: Deletes the specified comment from the document version.
- `GetDocument` — `GET /api/v1/documents/{DocumentId}`: Retrieves details of a document.
- `DeleteDocument` — `DELETE /api/v1/documents/{DocumentId}`: Permanently deletes the specified document and its associated metadata.
- `UpdateDocument` — `PATCH /api/v1/documents/{DocumentId}`: Updates the specified attributes of a document.
- `DeleteDocumentVersion` — `DELETE /api/v1/documentVersions/{DocumentId}/versions/{VersionId}#deletePriorVersions`: Deletes a specific version of a document.
- `GetFolder` — `GET /api/v1/folders/{FolderId}`: Retrieves the metadata of the specified folder.
- `DeleteFolder` — `DELETE /api/v1/folders/{FolderId}`: Permanently deletes the specified folder and its contents.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-workdocs-2016-05-01-openapi/`.
