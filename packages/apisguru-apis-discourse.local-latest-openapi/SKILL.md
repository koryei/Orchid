---
name: apisguru-apis-discourse-local-latest-openapi
description: Call the Discourse API Documentation API (version latest, 84 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-discourse.local-latest-openapi. Use when a task mentions Discourse API Documentation or operations such as getBackups, createBackup, downloadBackup.
---

# Discourse API Documentation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Discourse API Documentation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-discourse.local-latest-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-discourse.local-latest-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://discourse.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 84 shown)

- `getBackups` — `GET /admin/backups.json`: List backups
- `createBackup` — `POST /admin/backups.json`: Create backup
- `downloadBackup` — `GET /admin/backups/{filename}`: Download backup
- `sendDownloadBackupEmail` — `PUT /admin/backups/{filename}`: Send download backup email
- `adminListBadges` — `GET /admin/badges.json`: List badges
- `createBadge` — `POST /admin/badges.json`: Create badge
- `updateBadge` — `PUT /admin/badges/{id}.json`: Update badge
- `deleteBadge` — `DELETE /admin/badges/{id}.json`: Delete badge
- `createGroup` — `POST /admin/groups.json`: Create a group
- `deleteGroup` — `DELETE /admin/groups/{id}.json`: Delete a group
- `adminListUsers` — `GET /admin/users/list/{flag}.json`: Get a list of users
- `adminGetUser` — `GET /admin/users/{id}.json`: Get a user by id
- `deleteUser` — `DELETE /admin/users/{id}.json`: Delete a user
- `anonymizeUser` — `PUT /admin/users/{id}/anonymize.json`: Anonymize a user
- `logOutUser` — `POST /admin/users/{id}/log_out.json`: Log a user out
- `silenceUser` — `PUT /admin/users/{id}/silence.json`: Silence a user
- `suspendUser` — `PUT /admin/users/{id}/suspend.json`: Suspend a user
- `getCategory` — `GET /c/{id}/show.json`: Show category
- `listCategoryTopics` — `GET /c/{slug}/{id}.json`: List topics
- `listCategories` — `GET /categories.json`: Retrieves a list of categories
- `createCategory` — `POST /categories.json`: Creates a category
- `updateCategory` — `PUT /categories/{id}.json`: Updates a category
- `listUsersPublic` — `GET /directory_items.json`: Get a public list of users
- `listGroups` — `GET /groups.json`: List groups
- `getGroup` — `GET /groups/{id}.json`: Get a group

## Verify

Run `bun test` inside `packages/apisguru-apis-discourse.local-latest-openapi/`.
