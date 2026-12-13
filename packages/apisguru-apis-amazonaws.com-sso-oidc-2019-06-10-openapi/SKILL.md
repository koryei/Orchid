---
name: apisguru-apis-amazonaws-com-sso-oidc-2019-06-10-openapi
description: Call the AWS SSO OIDC API (version 2019-06-10, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-sso-oidc-2019-06-10-openapi. Use when a task mentions AWS SSO OIDC or operations such as CreateToken, RegisterClient, StartDeviceAuthorization.
---

# AWS SSO OIDC

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS SSO OIDC API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-sso-oidc-2019-06-10-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-sso-oidc-2019-06-10-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://oidc.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (3)

- `CreateToken` — `POST /token`: Creates and returns an access token for the authorized client.
- `RegisterClient` — `POST /client/register`: Registers a client with IAM Identity Center.
- `StartDeviceAuthorization` — `POST /device_authorization`: Initiates device authorization by requesting a pair of verification codes from the authorization…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-sso-oidc-2019-06-10-openapi/`.
