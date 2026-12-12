---
name: apisguru-apis-googleapis-com-dataform-v1beta1-openapi
description: Call the Dataform API API (version v1beta1, 43 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-dataform-v1beta1-openapi. Use when a task mentions Dataform API or operations such as dataform.projects.locations.repositories.workspaces.get, dataform.projects.locations.repositories.workspaces.delete, dataform.projects.locations.repositories.workflowConfigs.patch.
---

# Dataform API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Dataform API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-dataform-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-dataform-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://dataform.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 43 shown)

- `dataform.projects.locations.repositories.workspaces.get` — `GET /v1beta1/{name}`: Fetches a single Workspace.
- `dataform.projects.locations.repositories.workspaces.delete` — `DELETE /v1beta1/{name}`: Deletes a single Workspace.
- `dataform.projects.locations.repositories.workflowConfigs.patch` — `PATCH /v1beta1/{name}`: Updates a single WorkflowConfig.
- `dataform.projects.locations.list` — `GET /v1beta1/{name}/locations`: Lists information about the supported locations for this service.
- `dataform.projects.locations.repositories.workflowInvocations.cancel` — `POST /v1beta1/{name}:cancel`: Requests cancellation of a running WorkflowInvocation.
- `dataform.projects.locations.repositories.workspaces.commit` — `POST /v1beta1/{name}:commit`: Applies a Git commit for uncommitted files in a Workspace.
- `dataform.projects.locations.repositories.computeAccessTokenStatus` — `GET /v1beta1/{name}:computeAccessTokenStatus`: Computes a Repository's Git access token status.
- `dataform.projects.locations.repositories.workspaces.fetchFileGitStatuses` — `GET /v1beta1/{name}:fetchFileGitStatuses`: Fetches Git statuses for the files in a Workspace.
- `dataform.projects.locations.repositories.workspaces.fetchGitAheadBehind` — `GET /v1beta1/{name}:fetchGitAheadBehind`: Fetches Git ahead/behind against a remote branch.
- `dataform.projects.locations.repositories.fetchHistory` — `GET /v1beta1/{name}:fetchHistory`: Fetches a Repository's history of commits.
- `dataform.projects.locations.repositories.fetchRemoteBranches` — `GET /v1beta1/{name}:fetchRemoteBranches`: Fetches a Repository's remote branches.
- `dataform.projects.locations.repositories.workspaces.pull` — `POST /v1beta1/{name}:pull`: Pulls Git commits from the Repository's remote into a Workspace.
- `dataform.projects.locations.repositories.workspaces.push` — `POST /v1beta1/{name}:push`: Pushes Git commits from a Workspace to the Repository's remote.
- `dataform.projects.locations.repositories.workflowInvocations.query` — `GET /v1beta1/{name}:query`: Returns WorkflowInvocationActions in a given WorkflowInvocation.
- `dataform.projects.locations.repositories.queryDirectoryContents` — `GET /v1beta1/{name}:queryDirectoryContents`: Returns the contents of a given Repository directory.
- `dataform.projects.locations.repositories.readFile` — `GET /v1beta1/{name}:readFile`: Returns the contents of a file (inside a Repository).
- `dataform.projects.locations.repositories.workspaces.reset` — `POST /v1beta1/{name}:reset`: Performs a Git reset for uncommitted files in a Workspace.
- `dataform.projects.locations.repositories.compilationResults.list` — `GET /v1beta1/{parent}/compilationResults`: Lists CompilationResults in a given Repository.
- `dataform.projects.locations.repositories.compilationResults.create` — `POST /v1beta1/{parent}/compilationResults`: Creates a new CompilationResult in a given project and location.
- `dataform.projects.locations.repositories.releaseConfigs.list` — `GET /v1beta1/{parent}/releaseConfigs`: Lists ReleaseConfigs in a given Repository.
- `dataform.projects.locations.repositories.releaseConfigs.create` — `POST /v1beta1/{parent}/releaseConfigs`: Creates a new ReleaseConfig in a given Repository.
- `dataform.projects.locations.repositories.list` — `GET /v1beta1/{parent}/repositories`: Lists Repositories in a given project and location.
- `dataform.projects.locations.repositories.create` — `POST /v1beta1/{parent}/repositories`: Creates a new Repository in a given project and location.
- `dataform.projects.locations.repositories.workflowConfigs.list` — `GET /v1beta1/{parent}/workflowConfigs`: Lists WorkflowConfigs in a given Repository.
- `dataform.projects.locations.repositories.workflowConfigs.create` — `POST /v1beta1/{parent}/workflowConfigs`: Creates a new WorkflowConfig in a given Repository.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-dataform-v1beta1-openapi/`.
