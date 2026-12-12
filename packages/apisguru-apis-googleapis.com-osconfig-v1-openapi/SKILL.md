---
name: apisguru-apis-googleapis-com-osconfig-v1-openapi
description: Call the OS Config API API (version v1, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-osconfig-v1-openapi. Use when a task mentions OS Config API or operations such as osconfig.projects.patchJobs.get, osconfig.projects.patchDeployments.delete, osconfig.projects.patchDeployments.patch.
---

# OS Config API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the OS Config API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-osconfig-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-osconfig-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://osconfig.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (17)

- `osconfig.projects.patchJobs.get` — `GET /v1/{name}`: Get the patch job.
- `osconfig.projects.patchDeployments.delete` — `DELETE /v1/{name}`: Delete an OS Config patch deployment.
- `osconfig.projects.patchDeployments.patch` — `PATCH /v1/{name}`: Update an OS Config patch deployment.
- `osconfig.projects.patchJobs.cancel` — `POST /v1/{name}:cancel`: Cancel a patch job.
- `osconfig.projects.locations.osPolicyAssignments.listRevisions` — `GET /v1/{name}:listRevisions`: List the OS policy assignment revisions for a given OS policy assignment.
- `osconfig.projects.patchDeployments.pause` — `POST /v1/{name}:pause`: Change state of patch deployment to "PAUSED".
- `osconfig.projects.patchDeployments.resume` — `POST /v1/{name}:resume`: Change state of patch deployment back to "ACTIVE".
- `osconfig.projects.patchJobs.instanceDetails.list` — `GET /v1/{parent}/instanceDetails`: Get a list of instance details for a given patch job.
- `osconfig.projects.locations.instances.inventories.list` — `GET /v1/{parent}/inventories`: List inventory data for all VM instances in the specified zone.
- `osconfig.projects.locations.osPolicyAssignments.list` — `GET /v1/{parent}/osPolicyAssignments`: List the OS policy assignments under the parent resource.
- `osconfig.projects.locations.osPolicyAssignments.create` — `POST /v1/{parent}/osPolicyAssignments`: Create an OS policy assignment.
- `osconfig.projects.patchDeployments.list` — `GET /v1/{parent}/patchDeployments`: Get a page of OS Config patch deployments.
- `osconfig.projects.patchDeployments.create` — `POST /v1/{parent}/patchDeployments`: Create an OS Config patch deployment.
- `osconfig.projects.patchJobs.list` — `GET /v1/{parent}/patchJobs`: Get a list of patch jobs.
- `osconfig.projects.patchJobs.execute` — `POST /v1/{parent}/patchJobs:execute`: Patch VM instances by creating and running a patch job.
- `osconfig.projects.locations.instances.osPolicyAssignments.reports.list` — `GET /v1/{parent}/reports`: List OS policy assignment reports for all Compute Engine VM instances in the specified zone.
- `osconfig.projects.locations.instances.vulnerabilityReports.list` — `GET /v1/{parent}/vulnerabilityReports`: List vulnerability reports for all VM instances in the specified zone.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-osconfig-v1-openapi/`.
