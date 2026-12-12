---
name: apisguru-apis-googleapis-com-vmmigration-v1alpha1-openapi
description: Call the VM Migration API API (version v1alpha1, 34 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-vmmigration-v1alpha1-openapi. Use when a task mentions VM Migration API or operations such as vmmigration.projects.locations.sources.datacenterConnectors.upgradeAppliance, vmmigration.projects.locations.groups.addGroupMigration, vmmigration.projects.locations.groups.removeGroupMigration.
---

# VM Migration API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the VM Migration API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-vmmigration-v1alpha1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-vmmigration-v1alpha1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vmmigration.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 34 shown)

- `vmmigration.projects.locations.sources.datacenterConnectors.upgradeAppliance` — `POST /v1alpha1/{datacenterConnector}:upgradeAppliance`: Upgrades the appliance relate to this DatacenterConnector to the in-place updateable version.
- `vmmigration.projects.locations.groups.addGroupMigration` — `POST /v1alpha1/{group}:addGroupMigration`: Adds a MigratingVm to a Group.
- `vmmigration.projects.locations.groups.removeGroupMigration` — `POST /v1alpha1/{group}:removeGroupMigration`: Removes a MigratingVm from a Group.
- `vmmigration.projects.locations.sources.migratingVms.finalizeMigration` — `POST /v1alpha1/{migratingVm}:finalizeMigration`: Marks a migration as completed, deleting migration resources that are no longer being used.
- `vmmigration.projects.locations.sources.migratingVms.pauseMigration` — `POST /v1alpha1/{migratingVm}:pauseMigration`: Pauses a migration for a VM.
- `vmmigration.projects.locations.sources.migratingVms.resumeMigration` — `POST /v1alpha1/{migratingVm}:resumeMigration`: Resumes a migration for a VM.
- `vmmigration.projects.locations.sources.migratingVms.startMigration` — `POST /v1alpha1/{migratingVm}:startMigration`: Starts migration for a VM.
- `vmmigration.projects.locations.targetProjects.get` — `GET /v1alpha1/{name}`: Gets details of a single TargetProject.
- `vmmigration.projects.locations.targetProjects.delete` — `DELETE /v1alpha1/{name}`: Deletes a single TargetProject.
- `vmmigration.projects.locations.targetProjects.patch` — `PATCH /v1alpha1/{name}`: Updates the parameters of a single TargetProject.
- `vmmigration.projects.locations.list` — `GET /v1alpha1/{name}/locations`: Lists information about the supported locations for this service.
- `vmmigration.projects.locations.operations.list` — `GET /v1alpha1/{name}/operations`: Lists operations that match the specified filter in the request.
- `vmmigration.projects.locations.sources.migratingVms.cutoverJobs.cancel` — `POST /v1alpha1/{name}:cancel`: Initiates the cancellation of a running cutover job.
- `vmmigration.projects.locations.sources.migratingVms.cloneJobs.list` — `GET /v1alpha1/{parent}/cloneJobs`: Lists the CloneJobs of a migrating VM.
- `vmmigration.projects.locations.sources.migratingVms.cloneJobs.create` — `POST /v1alpha1/{parent}/cloneJobs`: Initiates a Clone of a specific migrating VM.
- `vmmigration.projects.locations.sources.migratingVms.cutoverJobs.list` — `GET /v1alpha1/{parent}/cutoverJobs`: Lists the CutoverJobs of a migrating VM.
- `vmmigration.projects.locations.sources.migratingVms.cutoverJobs.create` — `POST /v1alpha1/{parent}/cutoverJobs`: Initiates a Cutover of a specific migrating VM.
- `vmmigration.projects.locations.sources.datacenterConnectors.list` — `GET /v1alpha1/{parent}/datacenterConnectors`: Lists DatacenterConnectors in a given Source.
- `vmmigration.projects.locations.sources.datacenterConnectors.create` — `POST /v1alpha1/{parent}/datacenterConnectors`: Creates a new DatacenterConnector in a given Source.
- `vmmigration.projects.locations.groups.list` — `GET /v1alpha1/{parent}/groups`: Lists Groups in a given project and location.
- `vmmigration.projects.locations.groups.create` — `POST /v1alpha1/{parent}/groups`: Creates a new Group in a given project and location.
- `vmmigration.projects.locations.imageImports.imageImportJobs.list` — `GET /v1alpha1/{parent}/imageImportJobs`: Lists ImageImportJobs in a given project.
- `vmmigration.projects.locations.imageImports.list` — `GET /v1alpha1/{parent}/imageImports`: Lists ImageImports in a given project.
- `vmmigration.projects.locations.imageImports.create` — `POST /v1alpha1/{parent}/imageImports`: Creates a new ImageImport in a given project.
- `vmmigration.projects.locations.sources.migratingVms.list` — `GET /v1alpha1/{parent}/migratingVms`: Lists MigratingVms in a given Source.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-vmmigration-v1alpha1-openapi/`.
