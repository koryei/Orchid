---
name: apisguru-apis-vonage-com-reports-1-0-1-openapi
description: Call the Reports API API (version 1.0.1, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vonage.com-reports-1.0.1-openapi. Use when a task mentions Reports API or operations such as getCallLogs.
---

# Reports API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Reports API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vonage.com-reports-1.0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vonage.com-reports-1.0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.vonage.com/t/vbc.prod/reports`.
4. Authentication: HTTP Bearer (`bearerAuth`).

## Operations (1)

- `getCallLogs` — `GET /accounts/{account_id}/call-logs`: Retrieve call logs for your account

## Verify

Run `bun test` inside `packages/apisguru-apis-vonage.com-reports-1.0.1-openapi/`.
