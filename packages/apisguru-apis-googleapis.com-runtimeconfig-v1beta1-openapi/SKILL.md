---
name: apisguru-apis-googleapis-com-runtimeconfig-v1beta1-openapi
description: Call the Cloud Runtime Configuration API API (version v1beta1, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-runtimeconfig-v1beta1-openapi. Use when a task mentions Cloud Runtime Configuration API or operations such as runtimeconfig.projects.configs.waiters.get, runtimeconfig.projects.configs.variables.update, runtimeconfig.projects.configs.waiters.delete.
---

# Cloud Runtime Configuration API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Runtime Configuration API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-runtimeconfig-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-runtimeconfig-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://runtimeconfig.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (13)

- `runtimeconfig.projects.configs.waiters.get` — `GET /v1beta1/{name}`: Gets information about a single waiter.
- `runtimeconfig.projects.configs.variables.update` — `PUT /v1beta1/{name}`: Updates an existing variable with a new value.
- `runtimeconfig.projects.configs.waiters.delete` — `DELETE /v1beta1/{name}`: Deletes the waiter with the specified name.
- `runtimeconfig.projects.configs.variables.watch` — `POST /v1beta1/{name}:watch`: Watches a specific variable and waits for a change in the variable's value.
- `runtimeconfig.projects.configs.list` — `GET /v1beta1/{parent}/configs`: Lists all the RuntimeConfig resources within project.
- `runtimeconfig.projects.configs.create` — `POST /v1beta1/{parent}/configs`: Creates a new RuntimeConfig resource.
- `runtimeconfig.projects.configs.variables.list` — `GET /v1beta1/{parent}/variables`: Lists variables within given a configuration, matching any provided filters.
- `runtimeconfig.projects.configs.variables.create` — `POST /v1beta1/{parent}/variables`: Creates a variable within the given configuration.
- `runtimeconfig.projects.configs.waiters.list` — `GET /v1beta1/{parent}/waiters`: List waiters within the given configuration.
- `runtimeconfig.projects.configs.waiters.create` — `POST /v1beta1/{parent}/waiters`: Creates a Waiter resource.
- `runtimeconfig.projects.configs.getIamPolicy` — `GET /v1beta1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `runtimeconfig.projects.configs.setIamPolicy` — `POST /v1beta1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `runtimeconfig.projects.configs.waiters.testIamPermissions` — `POST /v1beta1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-runtimeconfig-v1beta1-openapi/`.
