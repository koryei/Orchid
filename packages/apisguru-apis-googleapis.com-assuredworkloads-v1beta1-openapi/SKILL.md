---
name: apisguru-apis-googleapis-com-assuredworkloads-v1beta1-openapi
description: Call the Assured Workloads API (version v1beta1, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-assuredworkloads-v1beta1-openapi. Use when a task mentions Assured Workloads, a Google Cloud compliance regime (IL4, CJIS, FedRAMP, HIPAA, ITAR), a workload violation, or operations such as assuredworkloads.organizations.locations.workloads.violations.get, assuredworkloads.organizations.locations.workloads.delete, assuredworkloads.organizations.locations.workloads.patch.
---

# Assured Workloads API

<!-- orchid-docs: polished -->

## When to use this

Use this package when you need to talk to the Assured Workloads API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand. Assured Workloads is a Google Cloud service that wraps projects and folders in a compliance regime, such as IL4, CJIS, FedRAMP High, HIPAA or ITAR, and reports violations when something drifts from that regime.

## Trigger phrases

Reach for this package when a request sounds like one of these:

- "List the Assured Workloads under organization 123 in us-east1." → `listWorkloads`
- "Create a workload with the IL4 compliance regime." → `createWorkload`
- "Rename this workload" / "change the display name or labels of a workload" → `patchWorkload`
- "Delete workload aw-1." → `deleteWorkload`
- "Show me violation v-1." → `getViolation`
- "List the violations in this workload, or across all workloads with `-` as the wildcard." → `listViolations`
- "Acknowledge this violation with a business justification." → `acknowledgeViolation`
- "Turn on resource violation monitoring for this workload." → `enableResourceMonitoring`
- "Restrict this workload to compliant resources only." → `restrictAllowedResources`
- "Would moving project 951040570662 into this workload cause compliance blockers?" → `analyzeWorkloadMove`
- "Is the create operation finished yet?" → `listOperations`

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-assuredworkloads-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id). Create a client with `createClient({ accessToken })` or `createClient({ apiKey })`.
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-assuredworkloads-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `callTool(name, input)` runs one.
3. Base URL: `https://assuredworkloads.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`). Both use the scope `https://www.googleapis.com/auth/cloud-platform`.
5. Errors: a non-2xx response throws `AssuredWorkloadsApiError` with `status` and the parsed `body`. Timeouts and unreadable responses throw `AssuredWorkloadsTransportError`. The client retries 408, 429, 500, 502, 503 and 504 with backoff.

## Operations (11)

- `assuredworkloads.organizations.locations.workloads.violations.get` — `GET /v1beta1/{name}`: Retrieves Assured Workload Violation based on ID.
- `assuredworkloads.organizations.locations.workloads.delete` — `DELETE /v1beta1/{name}`: Deletes the workload.
- `assuredworkloads.organizations.locations.workloads.patch` — `PATCH /v1beta1/{name}`: Updates an existing workload.
- `assuredworkloads.organizations.locations.operations.list` — `GET /v1beta1/{name}/operations`: Lists operations that match the specified filter in the request.
- `assuredworkloads.organizations.locations.workloads.violations.acknowledge` — `POST /v1beta1/{name}:acknowledge`: Acknowledges an existing violation.
- `assuredworkloads.organizations.locations.workloads.enableResourceMonitoring` — `POST /v1beta1/{name}:enableResourceMonitoring`: Enable resource violation monitoring for a workload.
- `assuredworkloads.organizations.locations.workloads.restrictAllowedResources` — `POST /v1beta1/{name}:restrictAllowedResources`: Restrict the list of resources allowed in the Workload environment.
- `assuredworkloads.organizations.locations.workloads.violations.list` — `GET /v1beta1/{parent}/violations`: Lists the Violations in the AssuredWorkload Environment.
- `assuredworkloads.organizations.locations.workloads.list` — `GET /v1beta1/{parent}/workloads`: Lists Assured Workloads under a CRM Node.
- `assuredworkloads.organizations.locations.workloads.create` — `POST /v1beta1/{parent}/workloads`: Creates Assured Workload.
- `assuredworkloads.organizations.locations.workloads.analyzeWorkloadMove` — `GET /v1beta1/{target}:analyzeWorkloadMove`: Analyzes a hypothetical move of a source resource to a target workload to surface compliance risks.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-assuredworkloads-v1beta1-openapi/`.
