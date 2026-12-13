---
name: apisguru-apis-googleapis-com-policytroubleshooter-v1beta-openapi
description: Call the Policy Troubleshooter API API (version v1beta, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-policytroubleshooter-v1beta-openapi. Use when a task mentions Policy Troubleshooter API or operations such as policytroubleshooter.iam.troubleshoot.
---

# Policy Troubleshooter API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Policy Troubleshooter API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-policytroubleshooter-v1beta-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-policytroubleshooter-v1beta-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://policytroubleshooter.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (1)

- `policytroubleshooter.iam.troubleshoot` — `POST /v1beta/iam:troubleshoot`: Checks whether a member has a specific permission for a specific resource, and explains why the…

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-policytroubleshooter-v1beta-openapi/`.
