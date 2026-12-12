---
name: apisguru-apis-azure-com-billing-2017-04-24-preview-swagger
description: Call the BillingManagementClient API (version 2017-04-24-preview, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-billing-2017-04-24-preview-swagger. Use when a task mentions BillingManagementClient or operations such as OperationsList, BillingPeriodsList, BillingPeriodsGet.
---

# BillingManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BillingManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-billing-2017-04-24-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-billing-2017-04-24-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `OperationsList` — `GET /providers/Microsoft.Billing/operations`: Lists all of the available billing REST API operations.
- `BillingPeriodsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods`: Lists the available billing periods for a subscription in reverse chronological order.
- `BillingPeriodsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}`: Gets a named billing period.
- `InvoicesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/invoices`: Lists the available invoices for a subscription in reverse chronological order beginning with the…
- `InvoicesGetLatest` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/invoices/latest`: Gets the most recent invoice.
- `InvoicesGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/invoices/{invoiceName}`: Gets a named invoice resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-billing-2017-04-24-preview-swagger/`.
