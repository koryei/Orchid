---
name: apisguru-apis-nexmo-com-verify-1-2-4-openapi
description: Call the Verify API API (version 1.2.4, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nexmo.com-verify-1.2.4-openapi. Use when a task mentions Verify API or operations such as verifyCheck, verifyControl, networkUnblock.
---

# Verify API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Verify API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nexmo.com-verify-1.2.4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nexmo.com-verify-1.2.4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.nexmo.com/verify`.
4. Authentication: none declared in the OpenAPI document.

## Operations (6)

- `verifyCheck` — `POST /check/{format}`: Verify Check
- `verifyControl` — `POST /control/{format}`: Verify Control
- `networkUnblock` — `POST /network-unblock`: Request a network unblock
- `verifyRequestWithPSD2` — `POST /psd2/{format}`: PSD2 (Payment Services Directive 2) Request
- `verifySearch` — `GET /search/{format}`: Verify Search
- `verifyRequest` — `POST /{format}`: Request a Verification

## Verify

Run `bun test` inside `packages/apisguru-apis-nexmo.com-verify-1.2.4-openapi/`.
