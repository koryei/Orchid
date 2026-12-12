---
name: apisguru-apis-gitlab-com-v3-swagger
description: Call the Gitlab API (version v3, 358 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-gitlab.com-v3-swagger. Use when a task mentions Gitlab or operations such as getV3ApplicationSettings, putV3ApplicationSettings, postV3CiLint.
---

# Gitlab

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Gitlab API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-gitlab.com-v3-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-gitlab.com-v3-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://gitlab.com/api`.
4. Authentication: API key (`privatetokenheader`), API key (`privatetokenquery`).

## Operations (25 of 358 shown)

- `getV3ApplicationSettings` — `GET /v3/application/settings`: Get the current application settings
- `putV3ApplicationSettings` — `PUT /v3/application/settings`: Modify application settings
- `postV3CiLint` — `POST /v3/ci/lint`: Validation of .gitlab-ci.yml content
- `getV3DeployKeys` — `GET /v3/deploy_keys`
- `getV3Dockerfiles` — `GET /v3/dockerfiles`: Get the list of the available template
- `getV3DockerfilesName` — `GET /v3/dockerfiles/{name}`: Get the text for a specific template present in local filesystem
- `getV3Gitignores` — `GET /v3/gitignores`: Get the list of the available template
- `getV3GitignoresName` — `GET /v3/gitignores/{name}`: Get the text for a specific template present in local filesystem
- `getV3GitlabCiYmls` — `GET /v3/gitlab_ci_ymls`: Get the list of the available template
- `getV3GitlabCiYmlsName` — `GET /v3/gitlab_ci_ymls/{name}`: Get the text for a specific template present in local filesystem
- `getV3Groups` — `GET /v3/groups`: Get a groups list
- `postV3Groups` — `POST /v3/groups`: Create a group. Available only for users who can create groups.
- `getV3GroupsOwned` — `GET /v3/groups/owned`: Get list of owned groups for authenticated user
- `getV3GroupsId` — `GET /v3/groups/{id}`: Get a single group, with containing projects.
- `putV3GroupsId` — `PUT /v3/groups/{id}`: Update a group. Available only for users who can administrate groups.
- `deleteV3GroupsId` — `DELETE /v3/groups/{id}`: Remove a group.
- `getV3GroupsIdAccessRequests` — `GET /v3/groups/{id}/access_requests`: Gets a list of access requests for a group.
- `postV3GroupsIdAccessRequests` — `POST /v3/groups/{id}/access_requests`: Requests access for the authenticated user to a group.
- `deleteV3GroupsIdAccessRequestsUserId` — `DELETE /v3/groups/{id}/access_requests/{user_id}`: Denies an access request for the given user.
- `putV3GroupsIdAccessRequestsUserIdApprove` — `PUT /v3/groups/{id}/access_requests/{user_id}/approve`: Approves an access request for the given user.
- `getV3GroupsIdIssues` — `GET /v3/groups/{id}/issues`: Get a list of group issues
- `getV3GroupsIdMembers` — `GET /v3/groups/{id}/members`: Gets a list of group or project members viewable by the authenticated user.
- `postV3GroupsIdMembers` — `POST /v3/groups/{id}/members`: Adds a member to a group or project.
- `getV3GroupsIdMembersUserId` — `GET /v3/groups/{id}/members/{user_id}`: Gets a member of a group or project.
- `putV3GroupsIdMembersUserId` — `PUT /v3/groups/{id}/members/{user_id}`: Updates a member of a group or project.

## Verify

Run `bun test` inside `packages/apisguru-apis-gitlab.com-v3-swagger/`.
