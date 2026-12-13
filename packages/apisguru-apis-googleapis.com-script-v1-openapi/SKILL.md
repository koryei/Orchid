---
name: apisguru-apis-googleapis-com-script-v1-openapi
description: Call the Apps Script API API (version v1, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-script-v1-openapi. Use when a task mentions Apps Script API or operations such as script.processes.list, script.processes.listScriptProcesses, script.projects.create.
---

# Apps Script API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Apps Script API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-script-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-script-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://script.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (16)

- `script.processes.list` — `GET /v1/processes`: List information about processes made by or on behalf of a user, such as process type and current…
- `script.processes.listScriptProcesses` — `GET /v1/processes:listScriptProcesses`: List information about a script's executed processes, such as process type and current status.
- `script.projects.create` — `POST /v1/projects`: Creates a new, empty script project with no script files and a base manifest file.
- `script.projects.get` — `GET /v1/projects/{scriptId}`: Gets a script project's metadata.
- `script.projects.getContent` — `GET /v1/projects/{scriptId}/content`: Gets the content of the script project, including the code source and metadata for each script file.
- `script.projects.updateContent` — `PUT /v1/projects/{scriptId}/content`: Updates the content of the specified script project.
- `script.projects.deployments.list` — `GET /v1/projects/{scriptId}/deployments`: Lists the deployments of an Apps Script project.
- `script.projects.deployments.create` — `POST /v1/projects/{scriptId}/deployments`: Creates a deployment of an Apps Script project.
- `script.projects.deployments.get` — `GET /v1/projects/{scriptId}/deployments/{deploymentId}`: Gets a deployment of an Apps Script project.
- `script.projects.deployments.update` — `PUT /v1/projects/{scriptId}/deployments/{deploymentId}`: Updates a deployment of an Apps Script project.
- `script.projects.deployments.delete` — `DELETE /v1/projects/{scriptId}/deployments/{deploymentId}`: Deletes a deployment of an Apps Script project.
- `script.projects.getMetrics` — `GET /v1/projects/{scriptId}/metrics`: Get metrics data for scripts, such as number of executions and active users.
- `script.projects.versions.list` — `GET /v1/projects/{scriptId}/versions`: List the versions of a script project.
- `script.projects.versions.create` — `POST /v1/projects/{scriptId}/versions`: Creates a new immutable version using the current code, with a unique version number.
- `script.projects.versions.get` — `GET /v1/projects/{scriptId}/versions/{versionNumber}`: Gets a version of a script project.
- `script.scripts.run` — `POST /v1/scripts/{scriptId}:run`: Runs a function in an Apps Script project.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-script-v1-openapi/`.
