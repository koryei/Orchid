---
name: apisguru-apis-codat-io-assess-1-0-openapi
description: Call the Codat Assess API (version 1.0, 27 operations) from TypeScript or through MCP tools using the Orchid package apisguru-apis-codat.io-assess-1.0-openapi. Use when a task mentions the Assess API or needs Codat financial reports, account categories, data integrity checks, Excel reports or commerce metrics.
---

# Assess API

<!-- orchid-docs: polished -->

## When to use this

Use this package when a task is about the Codat Assess API: small business financial data from Codat. It gives you a typed client and ready-made MCP tools (Model Context Protocol, a tool interface for AI assistants), so you do not have to write HTTP calls by hand.

Concrete triggers, each drawn from a real operation:

- "Get the enhanced balance sheet for company X" → `get-enhanced-balance-sheet`, or `get-accounts-for-enhanced-balance-sheet` for the accounts view.
- "Show the profit and loss statement" → `get-enhanced-profit-and-loss`, or `get-accounts-for-enhanced-profit-and-loss`.
- "List the cash flow transactions" → `get-enhanced-cash-flow-transactions`.
- "Which invoices are unpaid?" → `get-enhanced-invoices-report`.
- "Check whether banking and accounting records match" → `get-data-integrity-status`, then `get-data-integrity-summaries` and `get-data-integrity-details`.
- "Generate and download an Excel report" → `generate-excel-report`, `get-excel-report-generation-status`, then `get-excel-report`.
- "What categories can this account have?" → `list-available-account-categories` and `get-account-category`.
- "Confirm the category of these accounts" → `update-account-categories` or `update-account-category`.
- "What is the customer retention / lifetime value / revenue / orders / refunds metric?" → the matching `get-commerce-*-metrics` operation.
- "What is the marketing spend ratio?" → `get-accounting-marketing-metrics`.
- "What is the subscription revenue (MRR)?" → `get-recurring-revenue-metrics` or `request-recurring-revenue-metrics`.
- "Which financial metrics are available for this company?" → `get-enhanced-financial-metrics`.

Do not use it for other Codat products, such as accounting or banking raw data. This package only covers the Assess API described in `specs/valid/apisguru-apis-codat.io-assess-1.0-openapi.json`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-codat.io-assess-1.0-openapi/src/client.ts`. Use `new OrchidClient(options)` or `createClient(options)`. `SDK_ENDPOINTS` lists every operation as a method, path and operation id.
2. MCP: the tools live in `packages/apisguru-apis-codat.io-assess-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict Zod input schema, and `createMcpServer(client)` wires them to the SDK.
3. Base URL: `https://api.codat.io`.
4. Authentication: an API key in the `Authorization` header, as the word `Basic`, a space, then your base64-encoded key.
5. Path parameters: `companyId` and `connectionId` are UUIDs, `accountId` is a nominal account id, and `dataType` is one of `banking-accounts`, `banking-transactions`, `bankAccounts` or `accountTransactions`.
6. Common query parameters: `reportDate` (the report runs to this date), `numberOfPeriods`, `periodLength` (months per period), `periodUnit` (`Day`, `Week`, `Month`, `Year`), plus `page`, `pageSize` and `query` for paged endpoints.

## Errors and limits

- Non-2xx responses throw `ApiError` with `status` and `body`.
- The client retries 408, 429, 502, 503 and 504 responses and network failures twice by default (`maxRetries`), honouring `Retry-After` when present.
- Each request times out after 15 seconds by default (`timeoutMs`), and a caller `AbortSignal` is also respected.
- Some operations are marked deprecated in the OpenAPI document. They still work here.

## Verify

Run `bun test` inside `packages/apisguru-apis-codat.io-assess-1.0-openapi/`, and `bun run typecheck` for the strict TypeScript check.

The full operation table is in [`README.md`](README.md).
