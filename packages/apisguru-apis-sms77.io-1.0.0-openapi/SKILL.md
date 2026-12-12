---
name: apisguru-apis-sms77-io-1-0-0-openapi
description: Call the seven.io API API (version 1.0.0, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-sms77.io-1.0.0-openapi. Use when a task mentions seven.io API or operations such as Analytics, Balance, ContactsGet.
---

# seven.io API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the seven.io API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-sms77.io-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-sms77.io-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://gateway.seven.io/api`.
4. Authentication: API key (`ApiKeyAuth`).

## Operations (16)

- `Analytics` — `GET /analytics`
- `Balance` — `GET /balance`
- `ContactsGet` — `GET /contacts`
- `ContactsPOST` — `POST /contacts`
- `HooksGet` — `GET /hooks`
- `HooksPOST` — `POST /hooks`
- `Lookup` — `POST /lookup`
- `LookupCnam` — `POST /lookup/cnam`
- `LookupFormat` — `POST /lookup/format`
- `LookupHlr` — `POST /lookup/hlr`
- `LookupMnp` — `POST /lookup/mnp`
- `Pricing` — `GET /pricing`
- `Sms` — `POST /sms`
- `Status` — `GET /status`
- `ValidateForVoice` — `POST /validate_for_voice`
- `Voice` — `POST /voice`

## Verify

Run `bun test` inside `packages/apisguru-apis-sms77.io-1.0.0-openapi/`.
