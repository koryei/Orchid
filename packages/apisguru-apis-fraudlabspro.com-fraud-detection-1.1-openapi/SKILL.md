---
name: apisguru-apis-fraudlabspro-com-fraud-detection-1-1-openapi
description: Call the FraudLabs Pro Fraud Detection API (version 1.1, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-fraudlabspro.com-fraud-detection-1.1-openapi. Use when a task mentions FraudLabs Pro Fraud Detection or operations such as POST /v1/order/feedback, POST /v1/order/screen.
---

# FraudLabs Pro Fraud Detection

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the FraudLabs Pro Fraud Detection API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-fraudlabspro.com-fraud-detection-1.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-fraudlabspro.com-fraud-detection-1.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.fraudlabspro.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `POST /v1/order/feedback`: Feedback the status of an order transaction.
- `POST /v1/order/screen`: Screen order for payment fraud.

## Verify

Run `bun test` inside `packages/apisguru-apis-fraudlabspro.com-fraud-detection-1.1-openapi/`.
