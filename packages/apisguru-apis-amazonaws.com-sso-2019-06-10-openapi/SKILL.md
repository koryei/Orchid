---
name: apisguru-apis-amazonaws-com-sso-2019-06-10-openapi
description: Call the AWS Single Sign-On API (version 2019-06-10, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-sso-2019-06-10-openapi. Use when a task mentions AWS Single Sign-On or operations such as GetRoleCredentials, ListAccountRoles, ListAccounts.
---

# AWS Single Sign-On

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Single Sign-On API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-sso-2019-06-10-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-sso-2019-06-10-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://portal.sso.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (4)

- `GetRoleCredentials` — `GET /federation/credentials#role_name&account_id&x-amz-sso_bearer_token`: Returns the STS short-term credentials for a given role name that is assigned to the user.
- `ListAccountRoles` — `GET /assignment/roles#x-amz-sso_bearer_token&account_id`: Lists all roles that are assigned to the user for a given AWS account.
- `ListAccounts` — `GET /assignment/accounts#x-amz-sso_bearer_token`: Lists all AWS accounts assigned to the user.
- `Logout` — `POST /logout#x-amz-sso_bearer_token`: Removes the locally stored SSO tokens from the client-side cache and sends an API call to the IAM…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-sso-2019-06-10-openapi/`.
