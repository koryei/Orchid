---
name: apisguru-apis-va-gov-confirmation-0-0-1-openapi
description: Call the Veteran Confirmation API (version 0.0.1, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-va.gov-confirmation-0.0.1-openapi. Use when a task mentions Veteran Confirmation or operations such as getVeteranStatus.
---

# Veteran Confirmation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Veteran Confirmation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-va.gov-confirmation-0.0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-va.gov-confirmation-0.0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://sandbox-api.va.gov/services/veteranconfirmation/{version}`.
4. Authentication: API key (`apikey`).

## Operations (1)

- `getVeteranStatus` — `POST /status`: Get confirmation about an individual's Veteran status according to the VA

## Verify

Run `bun test` inside `packages/apisguru-apis-va.gov-confirmation-0.0.1-openapi/`.
