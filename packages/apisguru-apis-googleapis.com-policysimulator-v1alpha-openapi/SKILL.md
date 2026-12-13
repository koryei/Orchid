---
name: apisguru-apis-googleapis-com-policysimulator-v1alpha-openapi
description: Call the Policy Simulator API API (version v1alpha, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-policysimulator-v1alpha-openapi. Use when a task mentions Policy Simulator API or operations such as policysimulator.projects.locations.replays.operations.list, policysimulator.organizations.locations.orgPolicyViolationsPreviews.orgPolicyViolations.list, policysimulator.organizations.locations.orgPolicyViolationsPreviews.list.
---

# Policy Simulator API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Policy Simulator API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-policysimulator-v1alpha-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-policysimulator-v1alpha-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://policysimulator.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (8)

- `policysimulator.projects.locations.replays.operations.list` — `GET /v1alpha/{name}`: Lists operations that match the specified filter in the request.
- `policysimulator.organizations.locations.orgPolicyViolationsPreviews.orgPolicyViolations.list` — `GET /v1alpha/{parent}/orgPolicyViolations`: ListOrgPolicyViolations lists the OrgPolicyViolations that are present in an…
- `policysimulator.organizations.locations.orgPolicyViolationsPreviews.list` — `GET /v1alpha/{parent}/orgPolicyViolationsPreviews`: ListOrgPolicyViolationsPreviews lists each OrgPolicyViolationsPreview in an organization.
- `policysimulator.organizations.locations.orgPolicyViolationsPreviews.create` — `POST /v1alpha/{parent}/orgPolicyViolationsPreviews`: CreateOrgPolicyViolationsPreview creates an OrgPolicyViolationsPreview for the proposed changes in…
- `policysimulator.organizations.locations.orgPolicyViolationsPreviews.generate` — `POST /v1alpha/{parent}/orgPolicyViolationsPreviews:generate`: GenerateOrgPolicyViolationsPreview generates an OrgPolicyViolationsPreview for the proposed…
- `policysimulator.projects.locations.replays.list` — `GET /v1alpha/{parent}/replays`: Lists each Replay in a project, folder, or organization.
- `policysimulator.projects.locations.replays.create` — `POST /v1alpha/{parent}/replays`: Creates and starts a Replay using the given ReplayConfig.
- `policysimulator.projects.locations.replays.results.list` — `GET /v1alpha/{parent}/results`: Lists the results of running a Replay.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-policysimulator-v1alpha-openapi/`.
