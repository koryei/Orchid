---
name: apisguru-apis-amazonaws-com-dlm-2018-01-12-openapi
description: Call the Amazon Data Lifecycle Manager API (version 2018-01-12, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-dlm-2018-01-12-openapi. Use when a task mentions Amazon Data Lifecycle Manager or operations such as GetLifecyclePolicies, CreateLifecyclePolicy, GetLifecyclePolicy.
---

# Amazon Data Lifecycle Manager

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Data Lifecycle Manager API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-dlm-2018-01-12-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-dlm-2018-01-12-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://dlm.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (8)

- `GetLifecyclePolicies` — `GET /policies`: Gets summary information about all or the specified data lifecycle policies.
- `CreateLifecyclePolicy` — `POST /policies`: Creates a policy to manage the lifecycle of the specified Amazon Web Services resources.
- `GetLifecyclePolicy` — `GET /policies/{policyId}/`: Gets detailed information about the specified lifecycle policy.
- `DeleteLifecyclePolicy` — `DELETE /policies/{policyId}/`: Deletes the specified lifecycle policy and halts the automated operations that the policy specified.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Lists the tags for the specified resource.
- `TagResource` — `POST /tags/{resourceArn}`: Adds the specified tags to the specified resource.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Removes the specified tags from the specified resource.
- `UpdateLifecyclePolicy` — `PATCH /policies/{policyId}`: Updates the specified lifecycle policy.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-dlm-2018-01-12-openapi/`.
