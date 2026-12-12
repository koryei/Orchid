---
name: apisguru-apis-googleapis-com-acmedns-v1-openapi
description: Call the ACME DNS API API (version v1, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-acmedns-v1-openapi. Use when a task mentions ACME DNS API or operations such as acmedns.acmeChallengeSets.get, acmedns.acmeChallengeSets.rotateChallenges.
---

# ACME DNS API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ACME DNS API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-acmedns-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-acmedns-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://acmedns.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `acmedns.acmeChallengeSets.get` — `GET /v1/acmeChallengeSets/{rootDomain}`: Gets the ACME challenge set for a given domain name.
- `acmedns.acmeChallengeSets.rotateChallenges` — `POST /v1/acmeChallengeSets/{rootDomain}:rotateChallenges`: Rotate the ACME challenges for a given domain name.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-acmedns-v1-openapi/`.
