---
name: apisguru-apis-googleapis-com-notebooks-v1-openapi
description: Call the Notebooks API API (version v1, 41 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-notebooks-v1-openapi. Use when a task mentions Notebooks API or operations such as notebooks.projects.locations.schedules.get, notebooks.projects.locations.schedules.delete, notebooks.projects.locations.runtimes.patch.
---

# Notebooks API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Notebooks API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-notebooks-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-notebooks-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://notebooks.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 41 shown)

- `notebooks.projects.locations.schedules.get` — `GET /v1/{name}`: Gets details of schedule
- `notebooks.projects.locations.schedules.delete` — `DELETE /v1/{name}`: Deletes schedule and all underlying jobs
- `notebooks.projects.locations.runtimes.patch` — `PATCH /v1/{name}`: Update Notebook Runtime configuration.
- `notebooks.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `notebooks.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `notebooks.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `notebooks.projects.locations.runtimes.diagnose` — `POST /v1/{name}:diagnose`: Creates a Diagnostic File and runs Diagnostic Tool given a Runtime.
- `notebooks.projects.locations.instances.getInstanceHealth` — `GET /v1/{name}:getInstanceHealth`: Checks whether a notebook instance is healthy.
- `notebooks.projects.locations.runtimes.migrate` — `POST /v1/{name}:migrate`: Migrate an existing Runtime to a new Workbench Instance.
- `notebooks.projects.locations.runtimes.refreshRuntimeTokenInternal` — `POST /v1/{name}:refreshRuntimeTokenInternal`: Gets an access token for the consumer service account that the customer attached to the runtime.
- `notebooks.projects.locations.instances.report` — `POST /v1/{name}:report`: Allows notebook instances to report their latest instance information to the Notebooks API server.
- `notebooks.projects.locations.runtimes.reportEvent` — `POST /v1/{name}:reportEvent`: Reports and processes a runtime event.
- `notebooks.projects.locations.runtimes.reset` — `POST /v1/{name}:reset`: Resets a Managed Notebook Runtime.
- `notebooks.projects.locations.instances.rollback` — `POST /v1/{name}:rollback`: Rollbacks a notebook instance to the previous version.
- `notebooks.projects.locations.instances.setAccelerator` — `PATCH /v1/{name}:setAccelerator`: Updates the guest accelerators of a single Instance.
- `notebooks.projects.locations.instances.setLabels` — `PATCH /v1/{name}:setLabels`: Replaces all the labels of an Instance.
- `notebooks.projects.locations.instances.setMachineType` — `PATCH /v1/{name}:setMachineType`: Updates the machine type of a single Instance.
- `notebooks.projects.locations.runtimes.start` — `POST /v1/{name}:start`: Starts a Managed Notebook Runtime.
- `notebooks.projects.locations.runtimes.stop` — `POST /v1/{name}:stop`: Stops a Managed Notebook Runtime.
- `notebooks.projects.locations.runtimes.switch` — `POST /v1/{name}:switch`: Switch a Managed Notebook Runtime.
- `notebooks.projects.locations.schedules.trigger` — `POST /v1/{name}:trigger`: Triggers execution of an existing schedule.
- `notebooks.projects.locations.instances.updateConfig` — `PATCH /v1/{name}:updateConfig`: Update Notebook Instance configurations.
- `notebooks.projects.locations.instances.updateMetadataItems` — `PATCH /v1/{name}:updateMetadataItems`: Add/update metadata items for an instance.
- `notebooks.projects.locations.instances.updateShieldedInstanceConfig` — `PATCH /v1/{name}:updateShieldedInstanceConfig`: Updates the Shielded instance configuration of a single Instance.
- `notebooks.projects.locations.runtimes.upgrade` — `POST /v1/{name}:upgrade`: Upgrades a Managed Notebook Runtime to the latest version.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-notebooks-v1-openapi/`.
