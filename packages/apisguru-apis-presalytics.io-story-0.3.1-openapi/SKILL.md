---
name: apisguru-apis-presalytics-io-story-0-3-1-openapi
description: Call the Story API (version 0.3.1, 42 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-presalytics.io-story-0.3.1-openapi. Use when a task mentions Story or operations such as storyget, storypost, cachepost.
---

# Story

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Story API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-presalytics.io-story-0.3.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-presalytics.io-story-0.3.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/story`.
4. Authentication: HTTP Bearer (`jwt`).

## Operations (25 of 42 shown)

- `storyget` — `GET /`: Story: Get List of User Stories
- `storypost` — `POST /`: Story: Upload
- `cachepost` — `POST /cache`: Cache: Store Subdocument
- `cachenonceget` — `GET /cache/{nonce}`: Cache: Get Subdocument
- `collaboratorspost` — `POST /collaborators`: Collborators: Bulk Update (Admin Only)
- `getenvironment` — `GET /environment/`: Environment: Get
- `storypostfile` — `POST /file`: Story: Upload a File
- `storypostfilejson` — `POST /file/json`: Story: Upload a File (base64)
- `specnotags` — `GET /no_tags_spec`: Specification: No tags
- `storyoutlineschema` — `GET /outline-schema/{schema_version}/story-outline.json`: Story Outline Schema
- `storypermissiontypesget` — `GET /permission_types`: Permissions: List Permission Types
- `sessionidget` — `GET /sessions/{session_id}`: Sessions: Get
- `sessioniddelete` — `DELETE /sessions/{session_id}`: Sessions: Delete by Id
- `sessionsidviewsget` — `GET /sessions/{session_id}/views`: Views: List Session Views
- `sessionsidviewspost` — `POST /sessions/{session_id}/views`: Views: Create A Session View
- `viewsidget` — `GET /views/{view_id}`: Views: Get View
- `viewsiddelete` — `DELETE /views/{view_id}`: Views: Delete by Id
- `storyidget` — `GET /{id}`: Story: Get by Id
- `storyidput` — `PUT /{id}`: Story: Modify
- `storyiddelete` — `DELETE /{id}`: Story: Delete by Id
- `storyidanalytics` — `GET /{id}/analytics`: Story: View Analytics
- `storyidcollaboratorsget` — `GET /{id}/collaborators`: Story Collaborators: List
- `storyidcollaboratorspost` — `POST /{id}/collaborators`: Story Collaborators: Add New User
- `storyidcollaboratorsuseridpermissiontypeget` — `GET /{id}/collaborators/authorize/{story_collaborator_userid}/{permissiontype}`: Permissions: Story Authorization for a User
- `storyidcollaboratorsinactivepost` — `POST /{id}/collaborators/inactive`: Story Collaborators: Edit Inactive User Permission

## Verify

Run `bun test` inside `packages/apisguru-apis-presalytics.io-story-0.3.1-openapi/`.
