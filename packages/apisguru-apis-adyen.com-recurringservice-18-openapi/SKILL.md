---
name: apisguru-apis-adyen-com-recurringservice-18-openapi
description: Call the Adyen Recurring Service API (version 18, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-adyen.com-recurringservice-18-openapi. Use when a task mentions Adyen Recurring Service or operations such as POST /disable, POST /listRecurringDetails.
---

# Adyen Recurring Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Adyen Recurring Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-adyen.com-recurringservice-18-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-adyen.com-recurringservice-18-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://pal-test.adyen.com/pal/servlet/Recurring/v18`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `POST /disable`: Disables stored payment details.
- `POST /listRecurringDetails`: Retrieves stored payment details for a shopper.

## Verify

Run `bun test` inside `packages/apisguru-apis-adyen.com-recurringservice-18-openapi/`.
