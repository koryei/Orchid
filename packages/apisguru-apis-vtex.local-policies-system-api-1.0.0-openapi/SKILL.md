---
name: apisguru-apis-vtex-local-policies-system-api-1-0-0-openapi
description: Call the Policies System API API (version 1.0.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-policies-system-api-1.0.0-openapi. Use when a task mentions Policies System API or operations such as PolicyEvaluate, PolicyList, PolicyGet.
---

# Policies System API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Policies System API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-policies-system-api-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-policies-system-api-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (6)

- `PolicyEvaluate` — `POST /api/policy-engine/evaluate`: Evaluate Policies
- `PolicyList` — `GET /api/policy-engine/policies`: Get Policy List
- `PolicyGet` — `GET /api/policy-engine/policies/{id}`: Get Policy by ID
- `PUT /api/policy-engine/policies/{id}`: Update Policy
- `PolicyCreateOrUpdate` — `POST /api/policy-engine/policies/{id}`: Create Policy
- `PolicyDelete` — `DELETE /api/policy-engine/policies/{id}`: Delete Policy by ID

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-policies-system-api-1.0.0-openapi/`.
