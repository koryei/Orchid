---
name: apisguru-apis-whapi-com-accounts-2-0-0-swagger
description: Call the Accounts API API (version 2.0.0, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-whapi.com-accounts-2.0.0-swagger. Use when a task mentions Accounts API or operations such as getDetails, getBalance, setAccountFlags.
---

# Accounts API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Accounts API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-whapi.com-accounts-2.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-whapi.com-accounts-2.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://sandbox.whapi.com/v2/accounts`.
4. Authentication: none declared in the OpenAPI document.

## Operations (9)

- `getDetails` — `GET /account`: Retrieves details of a customers account
- `getBalance` — `GET /account/balance`: Get a customers account balance
- `setAccountFlags` — `POST /account/flags`: Sets a flag based on name to value provided for the user.
- `getPayments` — `GET /account/payments`: Gets a customer's account payments
- `getPlusCardDetails` — `GET /account/plusCard`: Gets a customer's plus card details if they exist.
- `setLostStolen` — `POST /account/plusCard/lostStolen`: Sets a customer's plus card as Lost/Stolen
- `setPhoneNumber` — `POST /account/plusCard/phone/{oldPhoneNumber}`: Sets a customer's plus card phone number
- `updatePin` — `PUT /account/plusCard/pin`: Updates a customer's plus card pin
- `setPin` — `POST /account/plusCard/pin`: Sets a customer's plus card pin

## Verify

Run `bun test` inside `packages/apisguru-apis-whapi.com-accounts-2.0.0-swagger/`.
