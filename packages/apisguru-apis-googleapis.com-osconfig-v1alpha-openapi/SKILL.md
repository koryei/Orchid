---
name: apisguru-apis-googleapis-com-osconfig-v1alpha-openapi
description: Call the OS Config API API (version v1alpha, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-osconfig-v1alpha-openapi. Use when a task mentions OS Config API or operations such as osconfig.projects.locations.osPolicyAssignments.operations.get, osconfig.projects.locations.osPolicyAssignments.delete, osconfig.projects.locations.osPolicyAssignments.patch.
---

# OS Config API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the OS Config API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-osconfig-v1alpha-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-osconfig-v1alpha-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://osconfig.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (11)

- `osconfig.projects.locations.osPolicyAssignments.operations.get` — `GET /v1alpha/{name}`: Gets the latest state of a long-running operation.
- `osconfig.projects.locations.osPolicyAssignments.delete` — `DELETE /v1alpha/{name}`: Delete the OS policy assignment.
- `osconfig.projects.locations.osPolicyAssignments.patch` — `PATCH /v1alpha/{name}`: Update an existing OS policy assignment.
- `osconfig.projects.locations.osPolicyAssignments.operations.cancel` — `POST /v1alpha/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `osconfig.projects.locations.osPolicyAssignments.listRevisions` — `GET /v1alpha/{name}:listRevisions`: List the OS policy assignment revisions for a given OS policy assignment.
- `osconfig.projects.locations.instanceOSPoliciesCompliances.list` — `GET /v1alpha/{parent}/instanceOSPoliciesCompliances`: List OS policies compliance data for all Compute Engine VM instances in the specified zone.
- `osconfig.projects.locations.instances.inventories.list` — `GET /v1alpha/{parent}/inventories`: List inventory data for all VM instances in the specified zone.
- `osconfig.projects.locations.osPolicyAssignments.list` — `GET /v1alpha/{parent}/osPolicyAssignments`: List the OS policy assignments under the parent resource.
- `osconfig.projects.locations.osPolicyAssignments.create` — `POST /v1alpha/{parent}/osPolicyAssignments`: Create an OS policy assignment.
- `osconfig.projects.locations.instances.osPolicyAssignments.reports.list` — `GET /v1alpha/{parent}/reports`: List OS policy assignment reports for all Compute Engine VM instances in the specified zone.
- `osconfig.projects.locations.instances.vulnerabilityReports.list` — `GET /v1alpha/{parent}/vulnerabilityReports`: List vulnerability reports for all VM instances in the specified zone.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-osconfig-v1alpha-openapi/`.
