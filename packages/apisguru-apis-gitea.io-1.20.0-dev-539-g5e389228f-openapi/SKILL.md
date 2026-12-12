---
name: apisguru-apis-gitea-io-1-20-0-dev-539-g5e389228f-openapi
description: Call the Gitea API. API (version 1.20.0+dev-539-g5e389228f, 346 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-gitea.io-1.20.0-dev-539-g5e389228f-openapi. Use when a task mentions Gitea API. or operations such as activitypubPerson, activitypubPersonInbox, adminCronList.
---

# Gitea API.

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Gitea API. API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-gitea.io-1.20.0-dev-539-g5e389228f-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-gitea.io-1.20.0-dev-539-g5e389228f-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/api/v1`.
4. Authentication: API key (`AccessToken`), API key (`AuthorizationHeaderToken`), HTTP Basic (`BasicAuth`), API key (`SudoHeader`), API key (`SudoParam`), API key (`TOTPHeader`), API key (`Token`).

## Operations (25 of 346 shown)

- `activitypubPerson` — `GET /activitypub/user-id/{user-id}`: Returns the Person actor for a user
- `activitypubPersonInbox` — `POST /activitypub/user-id/{user-id}/inbox`: Send to the inbox
- `adminCronList` — `GET /admin/cron`: List cron tasks
- `adminCronRun` — `POST /admin/cron/{task}`: Run cron task
- `adminGetAllEmails` — `GET /admin/emails`: List all emails
- `adminSearchEmails` — `GET /admin/emails/search`: Search all emails
- `adminListHooks` — `GET /admin/hooks`: List system's webhooks
- `adminCreateHook` — `POST /admin/hooks`: Create a hook
- `adminGetHook` — `GET /admin/hooks/{id}`: Get a hook
- `adminEditHook` — `PATCH /admin/hooks/{id}`: Update a hook
- `adminGetAllOrgs` — `GET /admin/orgs`: List all organizations
- `adminUnadoptedList` — `GET /admin/unadopted`: List unadopted repositories
- `adminAdoptRepository` — `POST /admin/unadopted/{owner}/{repo}`: Adopt unadopted files as a repository
- `adminDeleteUnadoptedRepository` — `DELETE /admin/unadopted/{owner}/{repo}`: Delete unadopted files
- `adminSearchUsers` — `GET /admin/users`: Search users according filter conditions
- `adminCreateUser` — `POST /admin/users`: Create a user
- `adminDeleteUser` — `DELETE /admin/users/{username}`: Delete a user
- `adminEditUser` — `PATCH /admin/users/{username}`: Edit an existing user
- `adminCreatePublicKey` — `POST /admin/users/{username}/keys`: Add a public key on behalf of a user
- `adminDeleteUserPublicKey` — `DELETE /admin/users/{username}/keys/{id}`: Delete a user's public key
- `adminCreateOrg` — `POST /admin/users/{username}/orgs`: Create an organization
- `adminRenameUser` — `POST /admin/users/{username}/rename`: Rename a user
- `adminCreateRepo` — `POST /admin/users/{username}/repos`: Create a repository on behalf of a user
- `adminDeleteHook` — `DELETE /amdin/hooks/{id}`: Delete a hook
- `renderMarkdown` — `POST /markdown`: Render a markdown document as HTML

## Verify

Run `bun test` inside `packages/apisguru-apis-gitea.io-1.20.0-dev-539-g5e389228f-openapi/`.
