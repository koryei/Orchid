---
name: apisguru-apis-azure-com-consumption-2018-11-01-preview-swagger
description: Call the ConsumptionManagementClient API (version 2018-11-01-preview, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-consumption-2018-11-01-preview-swagger. Use when a task mentions ConsumptionManagementClient or operations such as ChargesByBillingProfileList, CreditSummaryByBillingProfileGet, EventsByBillingProfileList.
---

# ConsumptionManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ConsumptionManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-consumption-2018-11-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-consumption-2018-11-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (9)

- `ChargesByBillingProfileList` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/charges`: Lists the charges by billing profile id for given start and end date.
- `CreditSummaryByBillingProfileGet` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/credits/balanceSummary`: The credit summary by billingAccountId and billingProfileId for given start and end date.
- `EventsByBillingProfileList` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/events`: Lists the events by billingAccountId and billingProfileId for given start and end date.
- `LotsByBillingProfileList` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/lots`: Lists the lots by billingAccountId and billingProfileId for given start and end date.
- `ChargesByInvoiceSectionList` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/invoiceSections/{invoiceSectionId}/providers/Microsoft.Consumption/charges`: Lists the charges by invoice section id for given start and end date.
- `ChargesByBillingAccountList` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/charges`: Lists the charges by billingAccountId for given start and end date.
- `BillingProfilePricesheetDownload` — `POST /providers/Microsoft.Consumption/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/pricesheet/default/download`: Get pricesheet data for invoice id (invoiceName).
- `InvoicePricesheetDownload` — `POST /providers/Microsoft.Consumption/billingAccounts/{billingAccountId}/invoices/{invoiceName}/pricesheet/default/download`: Get pricesheet data for invoice id (invoiceName).
- `OperationsList` — `GET /providers/Microsoft.Consumption/operations`: Lists all of the available consumption REST API operations.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-consumption-2018-11-01-preview-swagger/`.
