---
name: apisguru-apis-adyen-com-terminalapi-v1-1-openapi
description: Call the Adyen Terminal API API (version 1, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-adyen.com-terminalapi-v1-1-openapi. Use when a task mentions Adyen Terminal API or operations such as POST /admin, POST /balanceinquiry, POST /cardacquisition.
---

# Adyen Terminal API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Adyen Terminal API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-adyen.com-terminalapi-v1-1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-adyen.com-terminalapi-v1-1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://terminal-api-test.adyen.com/sync`.
4. Authentication: API key (`ApiKeyAuth`), HTTP Basic (`BasicAuth`).

## Operations (18)

- `POST /admin`: Admin Request
- `POST /balanceinquiry`: BalanceInquiry Request
- `POST /cardacquisition`: CardAcquisition Request
- `POST /cardreaderapdu`: CardReaderAPDU Request
- `POST /diagnosis`: Diagnosis Request
- `POST /display`: Display Request
- `POST /enableservice`: EnableService Request
- `POST /gettotals`: GetTotals Request
- `POST /input`: Input Request
- `POST /login`: Login Request
- `POST /logout`: Logout Request
- `POST /loyalty`: Loyalty Request
- `POST /payment`: Payment Request
- `POST /print`: Print Request
- `POST /reconciliation`: Reconciliation Request
- `POST /reversal`: Reversal Request
- `POST /storedvalue`: StoredValue Request
- `POST /transactionstatus`: TransactionStatus Request

## Verify

Run `bun test` inside `packages/apisguru-apis-adyen.com-terminalapi-v1-1-openapi/`.
