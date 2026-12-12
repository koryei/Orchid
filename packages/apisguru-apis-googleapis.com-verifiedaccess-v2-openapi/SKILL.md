---
name: apisguru-apis-googleapis-com-verifiedaccess-v2-openapi
description: Call the Chrome Verified Access API API (version v2, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-verifiedaccess-v2-openapi. Use when a task mentions Chrome Verified Access API or operations such as verifiedaccess.challenge.generate, verifiedaccess.challenge.verify.
---

# Chrome Verified Access API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Chrome Verified Access API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-verifiedaccess-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-verifiedaccess-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://verifiedaccess.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (2)

- `verifiedaccess.challenge.generate` — `POST /v2/challenge:generate`: Generates a new challenge.
- `verifiedaccess.challenge.verify` — `POST /v2/challenge:verify`: Verifies the challenge response.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-verifiedaccess-v2-openapi/`.
