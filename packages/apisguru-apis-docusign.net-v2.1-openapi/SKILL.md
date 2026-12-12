---
name: apisguru-apis-docusign-net-v2-1-openapi
description: Call the DocuSign REST API API (version v2.1, 402 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-docusign.net-v2.1-openapi. Use when a task mentions DocuSign REST API or operations such as ServiceInformationGetServiceInformation, ServiceInformationGetResourceInformation, AccountsPostAccounts.
---

# DocuSign REST API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DocuSign REST API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-docusign.net-v2.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-docusign.net-v2.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.docusign.net/restapi`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 402 shown)

- `ServiceInformationGetServiceInformation` — `GET /service_information`: Retrieves the available REST API versions.
- `ServiceInformationGetResourceInformation` — `GET /v2.1`: Lists resources for REST version specified
- `AccountsPostAccounts` — `POST /v2.1/accounts`: Creates new accounts.
- `AccountsGetProvisioning` — `GET /v2.1/accounts/provisioning`: Retrieves the account provisioning information for the account.
- `AccountsGetAccount` — `GET /v2.1/accounts/{accountId}`: Retrieves the account information for the specified account.
- `AccountsDeleteAccount` — `DELETE /v2.1/accounts/{accountId}`: Deletes the specified account.
- `BillingChargesGetAccountBillingCharges` — `GET /v2.1/accounts/{accountId}/billing_charges`: Gets list of recurring and usage charges for the account.
- `BillingInvoicesGetBillingInvoices` — `GET /v2.1/accounts/{accountId}/billing_invoices`: Get a List of Billing Invoices
- `BillingInvoicesGetBillingInvoice` — `GET /v2.1/accounts/{accountId}/billing_invoices/{invoiceId}`: Retrieves a billing invoice.
- `BillingInvoicesGetBillingInvoicesPastDue` — `GET /v2.1/accounts/{accountId}/billing_invoices_past_due`: Get a list of past due invoices.
- `BillingPaymentsGetPaymentList` — `GET /v2.1/accounts/{accountId}/billing_payments`: Gets payment information for one or more payments.
- `BillingPaymentsPostPayment` — `POST /v2.1/accounts/{accountId}/billing_payments`: Posts a payment to a past due invoice.
- `BillingPaymentsGetPayment` — `GET /v2.1/accounts/{accountId}/billing_payments/{paymentId}`: Gets billing payment information for a specific payment.
- `BillingPlanGetBillingPlan` — `GET /v2.1/accounts/{accountId}/billing_plan`: Get Account Billing Plan
- `BillingPlanPutBillingPlan` — `PUT /v2.1/accounts/{accountId}/billing_plan`: Updates an account billing plan.
- `BillingPlanGetCreditCardInfo` — `GET /v2.1/accounts/{accountId}/billing_plan/credit_card`: Get credit card information
- `BillingPlanGetDowngradeRequestBillingInfo` — `GET /v2.1/accounts/{accountId}/billing_plan/downgrade`: Returns downgrade plan information for the specified account.
- `BillingPlanPutDowngradeAccountBillingPlan` — `PUT /v2.1/accounts/{accountId}/billing_plan/downgrade`: Queues downgrade billing plan request for an account.
- `PurchasedEnvelopesPutPurchasedEnvelopes` — `PUT /v2.1/accounts/{accountId}/billing_plan/purchased_envelopes`: Reserved: Purchase additional envelopes.
- `BrandsGetBrands` — `GET /v2.1/accounts/{accountId}/brands`: Gets a list of brands.
- `BrandsPostBrands` — `POST /v2.1/accounts/{accountId}/brands`: Creates one or more brand profiles for an account.
- `BrandsDeleteBrands` — `DELETE /v2.1/accounts/{accountId}/brands`: Deletes one or more brand profiles.
- `BrandGetBrand` — `GET /v2.1/accounts/{accountId}/brands/{brandId}`: Gets information about a brand.
- `BrandPutBrand` — `PUT /v2.1/accounts/{accountId}/brands/{brandId}`: Updates an existing brand.
- `BrandDeleteBrand` — `DELETE /v2.1/accounts/{accountId}/brands/{brandId}`: Deletes a brand.

## Verify

Run `bun test` inside `packages/apisguru-apis-docusign.net-v2.1-openapi/`.
