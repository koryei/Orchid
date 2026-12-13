---
name: apisguru-apis-googleapis-com-bigquerydatapolicy-v1-openapi
description: Call the BigQuery Data Policy API API (version v1, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-bigquerydatapolicy-v1-openapi. Use when a task mentions BigQuery Data Policy API or operations such as bigquerydatapolicy.projects.locations.dataPolicies.get, bigquerydatapolicy.projects.locations.dataPolicies.delete, bigquerydatapolicy.projects.locations.dataPolicies.patch.
---

# BigQuery Data Policy API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BigQuery Data Policy API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-bigquerydatapolicy-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-bigquerydatapolicy-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://bigquerydatapolicy.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (9)

- `bigquerydatapolicy.projects.locations.dataPolicies.get` — `GET /v1/{name}`: Gets the data policy specified by its resource name.
- `bigquerydatapolicy.projects.locations.dataPolicies.delete` — `DELETE /v1/{name}`: Deletes the data policy specified by its resource name.
- `bigquerydatapolicy.projects.locations.dataPolicies.patch` — `PATCH /v1/{name}`: Updates the metadata for an existing data policy.
- `bigquerydatapolicy.projects.locations.dataPolicies.rename` — `POST /v1/{name}:rename`: Renames the id (display name) of the specified data policy.
- `bigquerydatapolicy.projects.locations.dataPolicies.list` — `GET /v1/{parent}/dataPolicies`: List all of the data policies in the specified parent project.
- `bigquerydatapolicy.projects.locations.dataPolicies.create` — `POST /v1/{parent}/dataPolicies`: Creates a new data policy under a project with the given dataPolicyId (used as the display name)…
- `bigquerydatapolicy.projects.locations.dataPolicies.getIamPolicy` — `POST /v1/{resource}:getIamPolicy`: Gets the IAM policy for the specified data policy.
- `bigquerydatapolicy.projects.locations.dataPolicies.setIamPolicy` — `POST /v1/{resource}:setIamPolicy`: Sets the IAM policy for the specified data policy.
- `bigquerydatapolicy.projects.locations.dataPolicies.testIamPermissions` — `POST /v1/{resource}:testIamPermissions`: Returns the caller's permission on the specified data policy resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-bigquerydatapolicy-v1-openapi/`.
