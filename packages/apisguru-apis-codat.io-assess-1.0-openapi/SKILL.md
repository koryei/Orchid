---
name: apisguru-apis-codat-io-assess-1-0-openapi
description: Call the Assess API API (version 1.0, 27 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-codat.io-assess-1.0-openapi. Use when a task mentions Assess API or operations such as get-accounts-for-enhanced-balance-sheet, get-enhanced-cash-flow-transactions, get-enhanced-invoices-report.
---

# Assess API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Assess API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-codat.io-assess-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-codat.io-assess-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.codat.io`.
4. Authentication: API key (`authheader`).

## Operations (25 of 27 shown)

- `get-accounts-for-enhanced-balance-sheet` — `GET /companies/{companyId}/reports/enhancedBalanceSheet/accounts`: Enhanced Balance Sheet Accounts
- `get-enhanced-cash-flow-transactions` — `GET /companies/{companyId}/reports/enhancedCashFlow/transactions`: Get enhanced cash flow report
- `get-enhanced-invoices-report` — `GET /companies/{companyId}/reports/enhancedInvoices`: Enhanced Invoices Report
- `get-accounts-for-enhanced-profit-and-loss` — `GET /companies/{companyId}/reports/enhancedProfitAndLoss/accounts`: Enhanced Profit and Loss Accounts
- `list-available-account-categories` — `GET /data/assess/accounts/categories`: List account categories
- `get-data-integrity-details` — `GET /data/companies/{companyId}/assess/dataTypes/{dataType}/dataIntegrity/details`: Lists data integrity details for date type
- `get-data-integrity-status` — `GET /data/companies/{companyId}/assess/dataTypes/{dataType}/dataIntegrity/status`: Get data integrity status
- `get-data-integrity-summaries` — `GET /data/companies/{companyId}/assess/dataTypes/{dataType}/dataIntegrity/summaries`: Get data integrity summary
- `get-excel-report-generation-status` — `GET /data/companies/{companyId}/assess/excel`: Get status of Excel report
- `generate-excel-report` — `POST /data/companies/{companyId}/assess/excel`: Generate an Excel report
- `get-excel-report` — `GET /data/companies/{companyId}/assess/excel/download`: Download generated excel report
- `download-excel-report` — `POST /data/companies/{companyId}/assess/excel/download`: Download generated excel report
- `get-accounting-marketing-metrics` — `GET /data/companies/{companyId}/connections/{connectionId}/assess/accountingMetrics/marketing`: Get the marketing metrics from an accounting source for a given company.
- `list-accounts-categories` — `GET /data/companies/{companyId}/connections/{connectionId}/assess/accounts/categories`: List suggested and confirmed account categories
- `update-accounts-categories` — `PATCH /data/companies/{companyId}/connections/{connectionId}/assess/accounts/categories`: Confirm categories for accounts
- `get-account-category` — `GET /data/companies/{companyId}/connections/{connectionId}/assess/accounts/{accountId}/categories`: Get suggested and/or confirmed category for a specific account
- `update-account-category` — `PATCH /data/companies/{companyId}/connections/{connectionId}/assess/accounts/{accountId}/categories`: Patch account categories
- `get-commerce-customer-retention-metrics` — `GET /data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/customerRetention`: Get the customer retention metrics for a specific company.
- `get-commerce-lifetime-value-metrics` — `GET /data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/lifetimeValue`: Get the lifetime value metric for a specific company.
- `get-commerce-orders-metrics` — `GET /data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/orders`: Get order information for a specific company
- `get-commerce-refunds-metrics` — `GET /data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/refunds`: Get the refunds information for a specific company
- `get-commerce-revenue-metrics` — `GET /data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/revenue`: Commerce Revenue Metrics
- `get-enhanced-balance-sheet` — `GET /data/companies/{companyId}/connections/{connectionId}/assess/enhancedBalanceSheet`: Enhanced Balance Sheet
- `get-enhanced-profit-and-loss` — `GET /data/companies/{companyId}/connections/{connectionId}/assess/enhancedProfitAndLoss`: Enhanced Profit and Loss
- `get-enhanced-financial-metrics` — `GET /data/companies/{companyId}/connections/{connectionId}/assess/financialMetrics`: List financial metrics

## Verify

Run `bun test` inside `packages/apisguru-apis-codat.io-assess-1.0-openapi/`.
