---
name: apisguru-apis-amadeus-com-amadeus-flight-order-management-7da6e
description: Call the Flight Order Management API (version 1.9.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amadeus.com-amadeus-flight-order-management-1.9.0-swagger. Use when a task mentions Flight Order Management or operations such as getFlightOrder, cancelFlightOrder.
---

# Flight Order Management

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Flight Order Management API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amadeus.com-amadeus-flight-order-management-1.9.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amadeus.com-amadeus-flight-order-management-1.9.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://test.api.amadeus.com/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `getFlightOrder` — `GET /booking/flight-orders/{flight-orderId}`: Retrieve a given flight order
- `cancelFlightOrder` — `DELETE /booking/flight-orders/{flight-orderId}`: Cancel a given flight order

## Verify

Run `bun test` inside `packages/apisguru-apis-amadeus.com-amadeus-flight-order-management-1.9.0-swagger/`.
