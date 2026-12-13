---
name: apisguru-apis-amazonaws-com-codecatalyst-2022-09-28-openapi
description: Call the Amazon CodeCatalyst API (version 2022-09-28, 33 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-codecatalyst-2022-09-28-openapi. Use when a task mentions Amazon CodeCatalyst or operations such as CreateAccessToken, ListAccessTokens, CreateDevEnvironment.
---

# Amazon CodeCatalyst

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon CodeCatalyst API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-codecatalyst-2022-09-28-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-codecatalyst-2022-09-28-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://codecatalyst.global.api.aws`.
4. Authentication: API key (`hmac`).

## Operations (25 of 33 shown)

- `CreateAccessToken` — `PUT /v1/accessTokens`: Creates a personal access token (PAT) for the current user.
- `ListAccessTokens` — `POST /v1/accessTokens`: Lists all personal access tokens (PATs) associated with the user who calls the API.
- `CreateDevEnvironment` — `PUT /v1/spaces/{spaceName}/projects/{projectName}/devEnvironments`: Creates a Dev Environment in Amazon CodeCatalyst, a cloud-based development environment that you…
- `ListDevEnvironments` — `POST /v1/spaces/{spaceName}/projects/{projectName}/devEnvironments`: Retrieves a list of Dev Environments in a project.
- `CreateProject` — `PUT /v1/spaces/{spaceName}/projects`: Creates a project in a specified space.
- `ListProjects` — `POST /v1/spaces/{spaceName}/projects`: Retrieves a list of projects.
- `GetSourceRepository` — `GET /v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{name}`: Returns information about a source repository.
- `CreateSourceRepository` — `PUT /v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{name}`: Creates an empty Git-based source repository in a specified project.
- `DeleteSourceRepository` — `DELETE /v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{name}`: Deletes a source repository in Amazon CodeCatalyst.
- `CreateSourceRepositoryBranch` — `PUT /v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{sourceRepositoryName}/branches/{name}`: Creates a branch in a specified source repository in Amazon CodeCatalyst.
- `DeleteAccessToken` — `DELETE /v1/accessTokens/{id}`: Deletes a specified personal access token (PAT).
- `GetDevEnvironment` — `GET /v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id}`: Returns information about a Dev Environment for a source repository in a project.
- `DeleteDevEnvironment` — `DELETE /v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id}`: Deletes a Dev Environment.
- `UpdateDevEnvironment` — `PATCH /v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id}`: Changes one or more values for a Dev Environment.
- `GetProject` — `GET /v1/spaces/{spaceName}/projects/{name}`: Returns information about a project.
- `DeleteProject` — `DELETE /v1/spaces/{spaceName}/projects/{name}`: Deletes a project in a space.
- `UpdateProject` — `PATCH /v1/spaces/{spaceName}/projects/{name}`: Changes one or more values for a project.
- `GetSpace` — `GET /v1/spaces/{name}`: Returns information about an space.
- `DeleteSpace` — `DELETE /v1/spaces/{name}`: Deletes a space.
- `UpdateSpace` — `PATCH /v1/spaces/{name}`: Changes one or more values for a space.
- `GetSourceRepositoryCloneUrls` — `GET /v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{sourceRepositoryName}/cloneUrls`: Returns information about the URLs that can be used with a Git client to clone a source repository.
- `GetSubscription` — `GET /v1/spaces/{spaceName}/subscription`: Returns information about the Amazon Web Services account used for billing purposes and the…
- `GetUserDetails` — `GET /userDetails`: Returns information about a user.
- `ListDevEnvironmentSessions` — `POST /v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{devEnvironmentId}/sessions`: Retrieves a list of active sessions for a Dev Environment in a project.
- `ListEventLogs` — `POST /v1/spaces/{spaceName}/eventLogs`: Retrieves a list of events that occurred during a specified time period in a space.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-codecatalyst-2022-09-28-openapi/`.
