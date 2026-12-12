---
name: apisguru-apis-plaid-com-2020-09-14-1-345-1-openapi
description: Call the The Plaid API API (version 2020-09-141.345.1, 200 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-plaid.com-2020-09-141.345.1-openapi. Use when a task mentions The Plaid API or operations such as accountsBalanceGet, accountsGet, applicationGet.
---

# The Plaid API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the The Plaid API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-plaid.com-2020-09-14_1.345.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-plaid.com-2020-09-14_1.345.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://production.plaid.com`.
4. Authentication: API key (`clientId`), API key (`plaidVersion`), API key (`secret`).

## Operations (25 of 200 shown)

- `accountsBalanceGet` — `POST /accounts/balance/get`: Retrieve real-time balance data
- `accountsGet` — `POST /accounts/get`: Retrieve accounts
- `applicationGet` — `POST /application/get`: Retrieve information about a Plaid application
- `assetReportAuditCopyCreate` — `POST /asset_report/audit_copy/create`: Create Asset Report Audit Copy
- `assetReportAuditCopyGet` — `POST /asset_report/audit_copy/get`: Retrieve an Asset Report Audit Copy
- `assetReportAuditCopyRemove` — `POST /asset_report/audit_copy/remove`: Remove Asset Report Audit Copy
- `assetReportCreate` — `POST /asset_report/create`: Create an Asset Report
- `assetReportFilter` — `POST /asset_report/filter`: Filter Asset Report
- `assetReportGet` — `POST /asset_report/get`: Retrieve an Asset Report
- `assetReportPdfGet` — `POST /asset_report/pdf/get`: Retrieve a PDF Asset Report
- `assetReportRefresh` — `POST /asset_report/refresh`: Refresh an Asset Report
- `assetReportRemove` — `POST /asset_report/remove`: Delete an Asset Report
- `authGet` — `POST /auth/get`: Retrieve auth data
- `bankTransferBalanceGet` — `POST /bank_transfer/balance/get`: Get balance of your Bank Transfer account
- `bankTransferCancel` — `POST /bank_transfer/cancel`: Cancel a bank transfer
- `bankTransferCreate` — `POST /bank_transfer/create`: Create a bank transfer
- `bankTransferEventList` — `POST /bank_transfer/event/list`: List bank transfer events
- `bankTransferEventSync` — `POST /bank_transfer/event/sync`: Sync bank transfer events
- `bankTransferGet` — `POST /bank_transfer/get`: Retrieve a bank transfer
- `bankTransferList` — `POST /bank_transfer/list`: List bank transfers
- `bankTransferMigrateAccount` — `POST /bank_transfer/migrate_account`: Migrate account into Bank Transfers
- `bankTransferSweepGet` — `POST /bank_transfer/sweep/get`: Retrieve a sweep
- `bankTransferSweepList` — `POST /bank_transfer/sweep/list`: List sweeps
- `creditBankEmploymentGet` — `POST /beta/credit/v1/bank_employment/get`: Retrieve information from the bank accounts used for employment verification
- `transactionsRulesCreate` — `POST /beta/transactions/rules/v1/create`: Create transaction category rule

## Verify

Run `bun test` inside `packages/apisguru-apis-plaid.com-2020-09-14_1.345.1-openapi/`.
