---
name: apisguru-apis-vtex-local-price-simulations-1-0-openapi
description: Call the Price Simulations API API (version 1.0, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-price-simulations-1.0-openapi. Use when a task mentions Price Simulations API or operations such as POST /v/custom-prices/rules, GET /v/custom-prices/rules/{priceAssociationId}, PUT /v/custom-prices/rules/{priceAssociationId}.
---

# Price Simulations API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Price Simulations API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-price-simulations-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-price-simulations-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (7)

- `POST /_v/custom-prices/rules`: Create price association
- `GET /_v/custom-prices/rules/{priceAssociationId}`: Get price association by ID
- `PUT /_v/custom-prices/rules/{priceAssociationId}`: Update price association by ID
- `DELETE /_v/custom-prices/rules/{priceAssociationId}`: Disassociate price association by ID
- `GET /_v/custom-prices/session/schema`: Get custom prices schema
- `POST /_v/custom-prices/session/schema`: Create or Update custom prices schema
- `POST /sessions/`: Update Order Configuration

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-price-simulations-1.0-openapi/`.
