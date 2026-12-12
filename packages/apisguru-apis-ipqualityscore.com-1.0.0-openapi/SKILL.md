---
name: apisguru-apis-ipqualityscore-com-1-0-0-openapi
description: Call the IPQualityScore API API (version 1.0.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ipqualityscore.com-1.0.0-openapi. Use when a task mentions IPQualityScore API or operations such as emailValidation, phoneValidation, maliciousUrlScanner.
---

# IPQualityScore API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the IPQualityScore API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ipqualityscore.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ipqualityscore.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://ipqualityscore.com/api`.
4. Authentication: none declared in the OpenAPI document.

## Operations (3)

- `emailValidation` — `GET /json/email/{YOUR_API_KEY_HERE}/{USER_EMAIL_HERE}`: Email Validation
- `phoneValidation` — `GET /json/phone/{YOUR_API_KEY_HERE}/{USER_PHONE_HERE}`: Phone Validation
- `maliciousUrlScanner` — `GET /json/url/{YOUR_API_KEY_HERE}/{URL_HERE}`: Malicious URL Scanner

## Verify

Run `bun test` inside `packages/apisguru-apis-ipqualityscore.com-1.0.0-openapi/`.
