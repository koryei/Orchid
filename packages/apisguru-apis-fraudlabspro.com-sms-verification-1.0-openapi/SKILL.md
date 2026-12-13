---
name: apisguru-apis-fraudlabspro-com-sms-verification-1-0-openapi
description: Call the FraudLabs Pro SMS Verification API (version 1.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-fraudlabspro.com-sms-verification-1.0-openapi. Use when a task mentions FraudLabs Pro SMS Verification or operations such as GET /v1/verification/result, POST /v1/verification/send.
---

# FraudLabs Pro SMS Verification

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the FraudLabs Pro SMS Verification API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-fraudlabspro.com-sms-verification-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-fraudlabspro.com-sms-verification-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.fraudlabspro.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `GET /v1/verification/result`: Verify that an OTP sent by the Send SMS Verification API is valid.
- `POST /v1/verification/send`: Send an SMS with verification code and a custom message for authentication purpose.

## Verify

Run `bun test` inside `packages/apisguru-apis-fraudlabspro.com-sms-verification-1.0-openapi/`.
