---
name: apisguru-apis-googleapis-com-iamcredentials-v1-openapi
description: Call the IAM Service Account Credentials API API (version v1, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-iamcredentials-v1-openapi. Use when a task mentions IAM Service Account Credentials API or operations such as iamcredentials.projects.serviceAccounts.generateAccessToken, iamcredentials.projects.serviceAccounts.generateIdToken, iamcredentials.projects.serviceAccounts.signBlob.
---

# IAM Service Account Credentials API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the IAM Service Account Credentials API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-iamcredentials-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-iamcredentials-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://iamcredentials.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (4)

- `iamcredentials.projects.serviceAccounts.generateAccessToken` — `POST /v1/{name}:generateAccessToken`: Generates an OAuth 2.0 access token for a service account.
- `iamcredentials.projects.serviceAccounts.generateIdToken` — `POST /v1/{name}:generateIdToken`: Generates an OpenID Connect ID token for a service account.
- `iamcredentials.projects.serviceAccounts.signBlob` — `POST /v1/{name}:signBlob`: Signs a blob using a service account's system-managed private key.
- `iamcredentials.projects.serviceAccounts.signJwt` — `POST /v1/{name}:signJwt`: Signs a JWT using a service account's system-managed private key.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-iamcredentials-v1-openapi/`.
