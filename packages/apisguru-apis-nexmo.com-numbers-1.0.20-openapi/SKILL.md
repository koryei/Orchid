---
name: apisguru-apis-nexmo-com-numbers-1-0-20-openapi
description: Call the Numbers API API (version 1.0.20, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nexmo.com-numbers-1.0.20-openapi. Use when a task mentions Numbers API or operations such as getOwnedNumbers, buyANumber, cancelANumber.
---

# Numbers API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Numbers API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nexmo.com-numbers-1.0.20-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nexmo.com-numbers-1.0.20-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://rest.nexmo.com`.
4. Authentication: API key (`apiKey`), API key (`apiSecret`).

## Operations (5)

- `getOwnedNumbers` — `GET /account/numbers`: List the numbers you own
- `buyANumber` — `POST /number/buy`: Buy a number
- `cancelANumber` — `POST /number/cancel`: Cancel a number
- `getAvailableNumbers` — `GET /number/search`: Search available numbers
- `updateANumber` — `POST /number/update`: Update a number

## Verify

Run `bun test` inside `packages/apisguru-apis-nexmo.com-numbers-1.0.20-openapi/`.
