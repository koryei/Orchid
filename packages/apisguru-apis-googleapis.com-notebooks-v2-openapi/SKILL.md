---
name: apisguru-apis-googleapis-com-notebooks-v2-openapi
description: Call the Notebooks API API (version v2, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-notebooks-v2-openapi. Use when a task mentions Notebooks API or operations such as notebooks.projects.locations.operations.get, notebooks.projects.locations.operations.delete, notebooks.projects.locations.instances.patch.
---

# Notebooks API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Notebooks API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-notebooks-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-notebooks-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://notebooks.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (22)

- `notebooks.projects.locations.operations.get` — `GET /v2/{name}`: Gets the latest state of a long-running operation.
- `notebooks.projects.locations.operations.delete` — `DELETE /v2/{name}`: Deletes a long-running operation.
- `notebooks.projects.locations.instances.patch` — `PATCH /v2/{name}`: UpdateInstance updates an Instance.
- `notebooks.projects.locations.instances.getConfig` — `GET /v2/{name}/instances:getConfig`: Gets general backend configurations that might also affect the frontend.
- `notebooks.projects.locations.list` — `GET /v2/{name}/locations`: Lists information about the supported locations for this service.
- `notebooks.projects.locations.operations.list` — `GET /v2/{name}/operations`: Lists operations that match the specified filter in the request.
- `notebooks.projects.locations.operations.cancel` — `POST /v2/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `notebooks.projects.locations.instances.diagnose` — `POST /v2/{name}:diagnose`: Creates a Diagnostic File and runs Diagnostic Tool given an Instance.
- `notebooks.projects.locations.instances.reportInfoSystem` — `POST /v2/{name}:reportInfoSystem`: Allows notebook instances to report their latest instance information to the Notebooks API server.
- `notebooks.projects.locations.instances.reset` — `POST /v2/{name}:reset`: Resets a notebook instance.
- `notebooks.projects.locations.instances.rollback` — `POST /v2/{name}:rollback`: Rollbacks a notebook instance to the previous version.
- `notebooks.projects.locations.instances.start` — `POST /v2/{name}:start`: Starts a notebook instance.
- `notebooks.projects.locations.instances.stop` — `POST /v2/{name}:stop`: Stops a notebook instance.
- `notebooks.projects.locations.instances.upgrade` — `POST /v2/{name}:upgrade`: Upgrades a notebook instance to the latest version.
- `notebooks.projects.locations.instances.upgradeSystem` — `POST /v2/{name}:upgradeSystem`: Allows notebook instances to upgrade themselves.
- `notebooks.projects.locations.instances.checkUpgradability` — `GET /v2/{notebookInstance}:checkUpgradability`: Checks whether a notebook instance is upgradable.
- `notebooks.projects.locations.instances.resizeDisk` — `POST /v2/{notebookInstance}:resizeDisk`: Resize a notebook instance disk to a higher capacity.
- `notebooks.projects.locations.instances.list` — `GET /v2/{parent}/instances`: Lists instances in a given project and location.
- `notebooks.projects.locations.instances.create` — `POST /v2/{parent}/instances`: Creates a new Instance in a given project and location.
- `notebooks.projects.locations.instances.getIamPolicy` — `GET /v2/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `notebooks.projects.locations.instances.setIamPolicy` — `POST /v2/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `notebooks.projects.locations.instances.testIamPermissions` — `POST /v2/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-notebooks-v2-openapi/`.
