---
name: apisguru-apis-googleapis-com-orgpolicy-v2-openapi
description: Call the Organization Policy API API (version v2, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-orgpolicy-v2-openapi. Use when a task mentions Organization Policy API or operations such as orgpolicy.projects.policies.get, orgpolicy.projects.policies.delete, orgpolicy.projects.policies.patch.
---

# Organization Policy API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Organization Policy API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-orgpolicy-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-orgpolicy-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://orgpolicy.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (9)

- `orgpolicy.projects.policies.get` — `GET /v2/{name}`: Gets a policy on a resource.
- `orgpolicy.projects.policies.delete` — `DELETE /v2/{name}`: Deletes a policy.
- `orgpolicy.projects.policies.patch` — `PATCH /v2/{name}`: Updates a policy.
- `orgpolicy.projects.policies.getEffectivePolicy` — `GET /v2/{name}:getEffectivePolicy`: Gets the effective policy on a resource.
- `orgpolicy.projects.constraints.list` — `GET /v2/{parent}/constraints`: Lists constraints that could be applied on the specified resource.
- `orgpolicy.organizations.customConstraints.list` — `GET /v2/{parent}/customConstraints`: Retrieves all of the custom constraints that exist on a particular organization resource.
- `orgpolicy.organizations.customConstraints.create` — `POST /v2/{parent}/customConstraints`: Creates a custom constraint.
- `orgpolicy.projects.policies.list` — `GET /v2/{parent}/policies`: Retrieves all of the policies that exist on a particular resource.
- `orgpolicy.projects.policies.create` — `POST /v2/{parent}/policies`: Creates a policy.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-orgpolicy-v2-openapi/`.
