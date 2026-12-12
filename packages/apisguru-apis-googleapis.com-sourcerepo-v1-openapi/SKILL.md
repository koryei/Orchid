---
name: apisguru-apis-googleapis-com-sourcerepo-v1-openapi
description: Call the Cloud Source Repositories API API (version v1, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-sourcerepo-v1-openapi. Use when a task mentions Cloud Source Repositories API or operations such as sourcerepo.projects.repos.get, sourcerepo.projects.repos.delete, sourcerepo.projects.repos.patch.
---

# Cloud Source Repositories API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Source Repositories API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-sourcerepo-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-sourcerepo-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://sourcerepo.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (11)

- `sourcerepo.projects.repos.get` — `GET /v1/{name}`: Returns information about a repo.
- `sourcerepo.projects.repos.delete` — `DELETE /v1/{name}`: Deletes a repo.
- `sourcerepo.projects.repos.patch` — `PATCH /v1/{name}`: Updates information about a repo.
- `sourcerepo.projects.getConfig` — `GET /v1/{name}/config`: Returns the Cloud Source Repositories configuration of the project.
- `sourcerepo.projects.updateConfig` — `PATCH /v1/{name}/config`: Updates the Cloud Source Repositories configuration of the project.
- `sourcerepo.projects.repos.list` — `GET /v1/{name}/repos`: Returns all repos belonging to a project.
- `sourcerepo.projects.repos.sync` — `POST /v1/{name}:sync`: Synchronize a connected repo.
- `sourcerepo.projects.repos.create` — `POST /v1/{parent}/repos`: Creates a repo in the given project with the given name.
- `sourcerepo.projects.repos.getIamPolicy` — `GET /v1/{resource}:getIamPolicy`: Gets the IAM policy policy for a resource.
- `sourcerepo.projects.repos.setIamPolicy` — `POST /v1/{resource}:setIamPolicy`: Sets the IAM policy on the specified resource.
- `sourcerepo.projects.repos.testIamPermissions` — `POST /v1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-sourcerepo-v1-openapi/`.
