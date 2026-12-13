---
name: apisguru-apis-googleapis-com-policysimulator-v1-openapi
description: Call the Policy Simulator API API (version v1, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-policysimulator-v1-openapi. Use when a task mentions Policy Simulator API or operations such as policysimulator.projects.locations.replays.operations.list, policysimulator.organizations.locations.orgPolicyViolationsPreviews.orgPolicyViolations.list, policysimulator.organizations.locations.orgPolicyViolationsPreviews.list.
---

# Policy Simulator API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Policy Simulator API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-policysimulator-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-policysimulator-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://policysimulator.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (6)

- `policysimulator.projects.locations.replays.operations.list` — `GET /v1/{name}`: Lists operations that match the specified filter in the request.
- `policysimulator.organizations.locations.orgPolicyViolationsPreviews.orgPolicyViolations.list` — `GET /v1/{parent}/orgPolicyViolations`: ListOrgPolicyViolations lists the OrgPolicyViolations that are present in an…
- `policysimulator.organizations.locations.orgPolicyViolationsPreviews.list` — `GET /v1/{parent}/orgPolicyViolationsPreviews`: ListOrgPolicyViolationsPreviews lists each OrgPolicyViolationsPreview in an organization.
- `policysimulator.organizations.locations.orgPolicyViolationsPreviews.create` — `POST /v1/{parent}/orgPolicyViolationsPreviews`: CreateOrgPolicyViolationsPreview creates an OrgPolicyViolationsPreview for the proposed changes in…
- `policysimulator.projects.locations.replays.create` — `POST /v1/{parent}/replays`: Creates and starts a Replay using the given ReplayConfig.
- `policysimulator.projects.locations.replays.results.list` — `GET /v1/{parent}/results`: Lists the results of running a Replay.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-policysimulator-v1-openapi/`.
