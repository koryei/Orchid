---
name: apisguru-apis-twilio-com-twilio-oauth-v1-1-53-0-openapi
description: Call the Twilio - Oauth API (version 1.53.0, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twiliooauthv1-1.53.0-openapi. Use when a task mentions Twilio - Oauth or operations such as FetchOpenidDiscovery, FetchCerts, CreateDeviceCode.
---

# Twilio - Oauth

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Oauth API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_oauth_v1-1.53.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_oauth_v1-1.53.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://oauth.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (5)

- `FetchOpenidDiscovery` — `GET /v1/.well-known/openid-configuration`: Fetch configuration details about the OpenID Connect Authorization Server
- `FetchCerts` — `GET /v1/certs`: Fetches public JWKs
- `CreateDeviceCode` — `POST /v1/device/code`: Issues a new Access token (optionally identitytoken & refreshtoken) in exchange of Oauth grant
- `CreateToken` — `POST /v1/token`: Issues a new Access token (optionally identitytoken & refreshtoken) in exchange of Oauth grant
- `FetchUserInfo` — `GET /v1/userinfo`: Retrieves the consented UserInfo and other claims about the logged-in subject (end-user).

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_oauth_v1-1.53.0-openapi/`.
