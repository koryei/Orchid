---
name: apisguru-apis-nexmo-com-conversion-1-0-1-openapi
description: Call the Nexmo Conversion API API (version 1.0.1, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nexmo.com-conversion-1.0.1-openapi. Use when a task mentions Nexmo Conversion API or operations such as smsConversion, voiceConversion.
---

# Nexmo Conversion API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Nexmo Conversion API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nexmo.com-conversion-1.0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nexmo.com-conversion-1.0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.nexmo.com/conversions`.
4. Authentication: API key (`apiKey`), API key (`apiSecret`), API key (`apiSig`).

## Operations (2)

- `smsConversion` — `POST /sms`: Tell Nexmo if your SMS message was successful
- `voiceConversion` — `POST /voice`: Tell Nexmo if your voice call was successful

## Verify

Run `bun test` inside `packages/apisguru-apis-nexmo.com-conversion-1.0.1-openapi/`.
