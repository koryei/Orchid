---
name: apisguru-apis-twilio-com-twilio-flex-v2-1-55-0-openapi
description: Call the Twilio - Flex API (version 1.55.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twilioflexv2-1.55.0-openapi. Use when a task mentions Twilio - Flex or operations such as CreateWebChannel.
---

# Twilio - Flex

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Flex API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_flex_v2-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_flex_v2-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://flex-api.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (1)

- `CreateWebChannel` — `POST /v2/WebChats`

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_flex_v2-1.55.0-openapi/`.
