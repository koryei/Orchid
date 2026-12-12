---
name: apisguru-apis-whapi-com-bets-2-0-0-openapi
description: Call the Bets API API (version 2.0.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-whapi.com-bets-2.0.0-openapi. Use when a task mentions Bets API or operations such as placeComplexBet, placeSingleBet, validateBetslip.
---

# Bets API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Bets API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-whapi.com-bets-2.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-whapi.com-bets-2.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://sandbox.whapi.com/v2/bets`.
4. Authentication: none declared in the OpenAPI document.

## Operations (6)

- `placeComplexBet` — `POST /bet/complex`: Places a multiple or a complex bet.
- `placeSingleBet` — `POST /bet/single`: Places a single bet
- `validateBetslip` — `POST /betslips`: Organises the betslip when one or more selections are made.
- `getFreeBets` — `GET /freebets`: Returns available free bets
- `getBetHistory` — `GET /history`: Retrieves the customer’s bet history.
- `cashin` — `PUT /{betId}/cashin`: Allows a trusted application to cash in a bet (take a return on a bet) on behalf of the customer

## Verify

Run `bun test` inside `packages/apisguru-apis-whapi.com-bets-2.0.0-openapi/`.
