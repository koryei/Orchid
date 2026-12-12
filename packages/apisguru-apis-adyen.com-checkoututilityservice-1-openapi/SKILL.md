---
name: apisguru-apis-adyen-com-checkoututilityservice-1-openapi
description: Call the Adyen Checkout Utility Service API (version 1, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-adyen.com-checkoututilityservice-1-openapi. Use when a task mentions Adyen Checkout Utility Service or operations such as POST /originKeys.
---

# Adyen Checkout Utility Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Adyen Checkout Utility Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-adyen.com-checkoututilityservice-1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-adyen.com-checkoututilityservice-1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://checkout-test.adyen.com/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `POST /originKeys`: Create originKey values for one or more merchant domains.

## Verify

Run `bun test` inside `packages/apisguru-apis-adyen.com-checkoututilityservice-1-openapi/`.
