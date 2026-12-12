---
name: apisguru-apis-googleapis-com-osconfig-v1beta-openapi
description: Call the OS Config API API (version v1beta, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-osconfig-v1beta-openapi. Use when a task mentions OS Config API or operations such as osconfig.projects.zones.instances.lookupEffectiveGuestPolicy, osconfig.projects.patchJobs.get, osconfig.projects.patchDeployments.delete.
---

# OS Config API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the OS Config API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-osconfig-v1beta-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-osconfig-v1beta-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://osconfig.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (14)

- `osconfig.projects.zones.instances.lookupEffectiveGuestPolicy` — `POST /v1beta/{instance}:lookupEffectiveGuestPolicy`: Lookup the effective guest policy that applies to a VM instance.
- `osconfig.projects.patchJobs.get` — `GET /v1beta/{name}`: Get the patch job.
- `osconfig.projects.patchDeployments.delete` — `DELETE /v1beta/{name}`: Delete an OS Config patch deployment.
- `osconfig.projects.patchDeployments.patch` — `PATCH /v1beta/{name}`: Update an OS Config patch deployment.
- `osconfig.projects.patchJobs.cancel` — `POST /v1beta/{name}:cancel`: Cancel a patch job.
- `osconfig.projects.patchDeployments.pause` — `POST /v1beta/{name}:pause`: Change state of patch deployment to "PAUSED".
- `osconfig.projects.patchDeployments.resume` — `POST /v1beta/{name}:resume`: Change state of patch deployment back to "ACTIVE".
- `osconfig.projects.guestPolicies.list` — `GET /v1beta/{parent}/guestPolicies`: Get a page of OS Config guest policies.
- `osconfig.projects.guestPolicies.create` — `POST /v1beta/{parent}/guestPolicies`: Create an OS Config guest policy.
- `osconfig.projects.patchJobs.instanceDetails.list` — `GET /v1beta/{parent}/instanceDetails`: Get a list of instance details for a given patch job.
- `osconfig.projects.patchDeployments.list` — `GET /v1beta/{parent}/patchDeployments`: Get a page of OS Config patch deployments.
- `osconfig.projects.patchDeployments.create` — `POST /v1beta/{parent}/patchDeployments`: Create an OS Config patch deployment.
- `osconfig.projects.patchJobs.list` — `GET /v1beta/{parent}/patchJobs`: Get a list of patch jobs.
- `osconfig.projects.patchJobs.execute` — `POST /v1beta/{parent}/patchJobs:execute`: Patch VM instances by creating and running a patch job.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-osconfig-v1beta-openapi/`.
