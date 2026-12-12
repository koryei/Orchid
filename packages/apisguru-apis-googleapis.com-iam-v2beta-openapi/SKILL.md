---
name: apisguru-apis-googleapis-com-iam-v2beta-openapi
description: Call the Identity and Access Management (IAM) API API (version v2beta, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-iam-v2beta-openapi. Use when a task mentions Identity and Access Management (IAM) API or operations such as iam.policies.operations.get, iam.policies.update, iam.policies.delete.
---

# Identity and Access Management (IAM) API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Identity and Access Management (IAM) API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-iam-v2beta-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-iam-v2beta-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://iam.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (5)

- `iam.policies.operations.get` — `GET /v2beta/{name}`: Gets the latest state of a long-running operation.
- `iam.policies.update` — `PUT /v2beta/{name}`: Updates the specified policy.
- `iam.policies.delete` — `DELETE /v2beta/{name}`: Deletes a policy.
- `iam.policies.listPolicies` — `GET /v2beta/{parent}`: Retrieves the policies of the specified kind that are attached to a resource.
- `iam.policies.createPolicy` — `POST /v2beta/{parent}`: Creates a policy.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-iam-v2beta-openapi/`.
