---
name: apisguru-apis-adyen-com-storedvalueservice-46-openapi
description: Call the Adyen Stored Value API API (version 46, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-adyen.com-storedvalueservice-46-openapi. Use when a task mentions Adyen Stored Value API or operations such as post-changeStatus, post-checkBalance, post-issue.
---

# Adyen Stored Value API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Adyen Stored Value API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-adyen.com-storedvalueservice-46-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-adyen.com-storedvalueservice-46-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://pal-test.adyen.com/pal/servlet/StoredValue/v46`.
4. Authentication: API key (`ApiKeyAuth`), HTTP Basic (`BasicAuth`).

## Operations (6)

- `post-changeStatus` — `POST /changeStatus`: Changes the status of the payment method.
- `post-checkBalance` — `POST /checkBalance`: Checks the balance.
- `post-issue` — `POST /issue`: Issues a new card.
- `post-load` — `POST /load`: Loads the payment method.
- `post-mergeBalance` — `POST /mergeBalance`: Merge the balance of two cards.
- `post-voidTransaction` — `POST /voidTransaction`: Voids a transaction.

## Verify

Run `bun test` inside `packages/apisguru-apis-adyen.com-storedvalueservice-46-openapi/`.
