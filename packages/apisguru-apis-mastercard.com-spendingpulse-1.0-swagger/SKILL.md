---
name: apisguru-apis-mastercard-com-spendingpulse-1-0-swagger
description: Call the Spending Pulse API (version 1.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mastercard.com-spendingpulse-1.0-swagger. Use when a task mentions Spending Pulse or operations such as GET /gasweekly, GET /parameters, GET /spendingpulse.
---

# Spending Pulse

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Spending Pulse API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mastercard.com-spendingpulse-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mastercard.com-spendingpulse-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.mastercard.com/spendingpulse/v1/spulse.svc`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `GET /gasweekly`: Returns the weekly gasoline report. This resource pulls back the report with ProductLine = "US…
- `GET /parameters`: Returns a distinct list of all reports are available and that one is subscribed to.
- `GET /spendingpulse`: Returns all Spending Pulse reports (with the exception of the gasoline weekly report, which has…
- `GET /subscription`: Returns a list of all reports one is currently subscribed to.

## Verify

Run `bun test` inside `packages/apisguru-apis-mastercard.com-spendingpulse-1.0-swagger/`.
