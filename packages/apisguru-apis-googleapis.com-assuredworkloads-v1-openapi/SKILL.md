---
name: apisguru-apis-googleapis-com-assuredworkloads-v1-openapi
description: Call the Assured Workloads API API (version v1, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-assuredworkloads-v1-openapi. Use when a task mentions Assured Workloads API or operations such as assuredworkloads.organizations.locations.workloads.violations.get, assuredworkloads.organizations.locations.workloads.delete, assuredworkloads.organizations.locations.workloads.patch.
---

# Assured Workloads API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Assured Workloads API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-assuredworkloads-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-assuredworkloads-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://assuredworkloads.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (12)

- `assuredworkloads.organizations.locations.workloads.violations.get` — `GET /v1/{name}`: Retrieves Assured Workload Violation based on ID.
- `assuredworkloads.organizations.locations.workloads.delete` — `DELETE /v1/{name}`: Deletes the workload.
- `assuredworkloads.organizations.locations.workloads.patch` — `PATCH /v1/{name}`: Updates an existing workload.
- `assuredworkloads.organizations.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `assuredworkloads.organizations.locations.workloads.violations.acknowledge` — `POST /v1/{name}:acknowledge`: Acknowledges an existing violation.
- `assuredworkloads.organizations.locations.workloads.enableResourceMonitoring` — `POST /v1/{name}:enableResourceMonitoring`: Enable resource violation monitoring for a workload.
- `assuredworkloads.organizations.locations.workloads.mutatePartnerPermissions` — `PATCH /v1/{name}:mutatePartnerPermissions`: Update the permissions settings for an existing partner workload.
- `assuredworkloads.organizations.locations.workloads.restrictAllowedResources` — `POST /v1/{name}:restrictAllowedResources`: Restrict the list of resources allowed in the Workload environment.
- `assuredworkloads.organizations.locations.workloads.violations.list` — `GET /v1/{parent}/violations`: Lists the Violations in the AssuredWorkload Environment.
- `assuredworkloads.organizations.locations.workloads.list` — `GET /v1/{parent}/workloads`: Lists Assured Workloads under a CRM Node.
- `assuredworkloads.organizations.locations.workloads.create` — `POST /v1/{parent}/workloads`: Creates Assured Workload.
- `assuredworkloads.organizations.locations.workloads.analyzeWorkloadMove` — `GET /v1/{target}:analyzeWorkloadMove`: Analyzes a hypothetical move of a source resource to a target workload to surface compliance risks.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-assuredworkloads-v1-openapi/`.
