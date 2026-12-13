---
name: apisguru-apis-idtbeyond-com-1-1-7-swagger
description: Call the Active Documentation for /v1 API (version 1.1.7, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-idtbeyond.com-1.1.7-swagger. Use when a task mentions Active Documentation for /v1 or operations such as GET /iatu/balance, GET /iatu/charges/reports/all, GET /iatu/charges/reports/all.csv.
---

# Active Documentation for /v1

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Active Documentation for /v1 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-idtbeyond.com-1.1.7-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-idtbeyond.com-1.1.7-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.idtbeyond.com/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (15)

- `GET /iatu/balance`: Account balance
- `GET /iatu/charges/reports/all`: List of account charges in JSON
- `GET /iatu/charges/reports/all.csv`: List of account charges in CSV
- `GET /iatu/number-validator`: Mobile number validation
- `GET /iatu/products/promotions`: Current promotions
- `GET /iatu/products/reports/all`: Get a list of products in JSON format
- `GET /iatu/products/reports/all.csv`: Get a list of products in CSV format
- `GET /iatu/products/reports/local-value`: Get the estimated Local Value of a product
- `POST /iatu/topups`: Topup a mobile phone
- `POST /iatu/topups/reports`: Search topups transactions
- `GET /iatu/topups/reports/all`: List of account topups in JSON
- `GET /iatu/topups/reports/all.csv`: List of account topups in CSV
- `GET /iatu/topups/reports/totals`: Summary of account topups in JSON
- `POST /iatu/topups/reverse`: Reversal of a Topup
- `GET /status`: Status check

## Verify

Run `bun test` inside `packages/apisguru-apis-idtbeyond.com-1.1.7-swagger/`.
