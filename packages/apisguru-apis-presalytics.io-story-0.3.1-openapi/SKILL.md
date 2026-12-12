---
name: apisguru-apis-presalytics-io-story-0-3-1-openapi
description: Call the Presalytics Story API (version 0.3.1, 42 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-presalytics.io-story-0.3.1-openapi. Use when a task mentions Story, story outlines, story collaborators, viewing sessions or page views.
---

# Story

<!-- orchid-docs: polished -->

The Story API is the main entry point of the Presalytics analytics platform: it creates, edits and publishes stories, and tracks who viewed them. This package wraps all 42 of its operations.

## When to use this

Use this package when a task is about Presalytics stories and you want a typed client or ready-made MCP tools instead of writing HTTP calls by hand. Typical requests that should trigger it:

- "List my stories" or "fetch story `<id>` with its collaborators" - `story_get`, `story_id_get`.
- "Upload this pptx as a new story" or "add this file to an existing story" - `story_post_file`, `story_post_file_json`, `story_id_file_post`.
- "Read or replace the outline of a story" - `story_id_outline_get`, `story_id_outline_post`.
- "Who can edit this story?" or "give this user editor rights" - `story_id_collaborators_get`, `story_id_collaborators_userid_put`, `story_id_collaborators_post`.
- "Can this user view this story?" - `story_id_collaborators_userid_permissiontype_get`.
- "Show the analytics or the reveal.js slides for a story" - `story_id_analytics`, `story_id_reveal`, `story_id_public`.
- "Open a viewing session and record a page view" - `story_id_session_post`, `sessions_id_views_post`.
- "Send a message in the story conversation" or "list the events of a story" - `story_id_messages_post`, `story_id_events_get`.

Do not use it for unrelated APIs, and never point it at another host: the client refuses base URLs that differ in origin, carry credentials, or hide path traversal.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-presalytics.io-story-0.3.1-openapi/src/client.ts`. Build it with `createClient({ token })` or `new OrchidClient({ token })`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-presalytics.io-story-0.3.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation, each with a strict input schema; `createMcpServer(client)` gives you `listTools()` and `callTool(name, input)`.
3. Base URL: `https://api.presalytics.io/story`. Send a JWT bearer token; most operations return 401 without one.
4. Ids are UUIDs: story `id`, `session_id`, `view_id`, `story_collaborator_userid`, `nonce` and `ooxml_automation_id`.

## Operations (25 of 42 shown)

- `story_get` - `GET /`: Story: Get List of User Stories
- `story_post` - `POST /`: Story: Upload
- `cache_post` - `POST /cache`: Cache: Store Subdocument
- `cache_nonce_get` - `GET /cache/{nonce}`: Cache: Get Subdocument
- `collaborators_post` - `POST /collaborators`: Collborators: Bulk Update (Admin Only)
- `get_environment` - `GET /environment/`: Environment: Get
- `story_post_file` - `POST /file`: Story: Upload a File
- `story_post_file_json` - `POST /file/json`: Story: Upload a File (base64)
- `spec_no_tags` - `GET /no_tags_spec`: Specification: No tags
- `story_outline_schema` - `GET /outline-schema/{schema_version}/story-outline.json`: Story Outline Schema
- `story_permission_types_get` - `GET /permission_types`: Permissions: List Permission Types
- `session_id_get` - `GET /sessions/{session_id}`: Sessions: Get
- `session_id_delete` - `DELETE /sessions/{session_id}`: Sessions: Delete by Id
- `sessions_id_views_get` - `GET /sessions/{session_id}/views`: Views: List Session Views
- `sessions_id_views_post` - `POST /sessions/{session_id}/views`: Views: Create A Session View
- `views_id_get` - `GET /views/{view_id}`: Views: Get View
- `views_id_delete` - `DELETE /views/{view_id}`: Views: Delete by Id
- `story_id_get` - `GET /{id}`: Story: Get by Id
- `story_id_put` - `PUT /{id}`: Story: Modify
- `story_id_delete` - `DELETE /{id}`: Story: Delete by Id
- `story_id_analytics` - `GET /{id}/analytics`: Story: View Analytics
- `story_id_collaborators_get` - `GET /{id}/collaborators`: Story Collaborators: List
- `story_id_collaborators_post` - `POST /{id}/collaborators`: Story Collaborators: Add New User
- `story_id_collaborators_userid_permissiontype_get` - `GET /{id}/collaborators/authorize/{story_collaborator_userid}/{permissiontype}`: Permissions: Story Authorization for a User
- `story_id_collaborators_inactive_post` - `POST /{id}/collaborators/inactive`: Story Collaborators: Edit Inactive User Permission

The other 17 operations (for example `story_id_outline_get`, `story_id_session_post` and `story_id_messages_post`) are in `SDK_ENDPOINTS` and `MCP_TOOLS`.

## Good to know

- Responses that are not 2xx throw `ApiError` with `status` and `body`. 429, 502, 503 and 504 are retried up to `maxRetries` times.
- Some operations return raw text or HTML (`story_id_reveal`, `story_id_public`, `story_id_analytics`, `story_id_outline_get`, `cache_nonce_get`) and `story_id_file_ooxmlautomationid_get` returns a `Blob`.
- Void operations (204 responses) resolve to `undefined`; the MCP tool reports them as `OK`.

## Verify

Run `bun test` inside `packages/apisguru-apis-presalytics.io-story-0.3.1-openapi/`.
