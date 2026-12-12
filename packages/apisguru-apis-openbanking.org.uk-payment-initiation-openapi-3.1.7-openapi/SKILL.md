---
name: apisguru-apis-openbanking-org-uk-payment-initiation-openap-16904
description: Call the Payment Initiation API API (version 3.1.7, 41 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-openbanking.org.uk-payment-initiation-openapi-3.1.7-openapi. Use when a task mentions Payment Initiation API or operations such as CreateDomesticPaymentConsents, GetDomesticPaymentConsentsConsentId, GetDomesticPaymentConsentsConsentIdFundsConfirmation.
---

# Payment Initiation API

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the Payment Initiation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Trigger phrases that mean this package is a good fit:

- "Create a domestic payment consent" or "start a UK Open Banking payment".
- "Read the status of a payment consent" or "has this consent been authorised yet".
- "Check whether the payer has the funds" for a domestic, international or scheduled international consent.
- "Submit the domestic payment against this consent".
- "Fetch the payment details for a domestic / scheduled / standing order payment".
- "Upload the payment file for a file payment consent" or "download the report file for a file payment".
- "Set up a standing order" or "set up a scheduled payment", domestic or international.
- "Look up an international payment" or "read an international standing order".
- "Call the Payment Initiation API from an AI assistant" (use the MCP tools).

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-openbanking.org.uk-payment-initiation-openapi-3.1.7-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id). Use `createClient({ accessToken })` or `new OrchidClient(options)`.
2. MCP: the tools live in `packages/apisguru-apis-openbanking.org.uk-payment-initiation-openapi-3.1.7-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema; call them with `MCP_SERVER.callTool(name, input)`.
3. Base URL: the API root is `https://openbanking.org.uk`; the SDK defaults to `https://openbanking.org.uk/open-banking/v3.1/pisp`.
4. Authentication: an OAuth 2.0 bearer token (`PSUOAuth2Security` or `TPPOAuth2Security`). Pass it as `accessToken`, or as a per-call `authorization` header.

## Operations (25 of 41 shown)

- `CreateDomesticPaymentConsents` — `POST /domestic-payment-consents`: Create Domestic Payment Consents
- `GetDomesticPaymentConsentsConsentId` — `GET /domestic-payment-consents/{ConsentId}`: Get Domestic Payment Consents
- `GetDomesticPaymentConsentsConsentIdFundsConfirmation` — `GET /domestic-payment-consents/{ConsentId}/funds-confirmation`: Get Domestic Payment Consents Funds Confirmation
- `CreateDomesticPayments` — `POST /domestic-payments`: Create Domestic Payments
- `GetDomesticPaymentsDomesticPaymentId` — `GET /domestic-payments/{DomesticPaymentId}`: Get Domestic Payments
- `GetDomesticPaymentsDomesticPaymentIdPaymentDetails` — `GET /domestic-payments/{DomesticPaymentId}/payment-details`: Get Payment Details
- `CreateDomesticScheduledPaymentConsents` — `POST /domestic-scheduled-payment-consents`: Create Domestic Scheduled Payment Consents
- `GetDomesticScheduledPaymentConsentsConsentId` — `GET /domestic-scheduled-payment-consents/{ConsentId}`: Get Domestic Scheduled Payment Consents
- `CreateDomesticScheduledPayments` — `POST /domestic-scheduled-payments`: Create Domestic Scheduled Payments
- `GetDomesticScheduledPaymentsDomesticScheduledPaymentId` — `GET /domestic-scheduled-payments/{DomesticScheduledPaymentId}`: Get Domestic Scheduled Payments
- `GetDomesticScheduledPaymentsDomesticScheduledPaymentIdPaymentDetails` — `GET /domestic-scheduled-payments/{DomesticScheduledPaymentId}/payment-details`: Get Payment Details
- `CreateDomesticStandingOrderConsents` — `POST /domestic-standing-order-consents`: Create Domestic Standing Order Consents
- `GetDomesticStandingOrderConsentsConsentId` — `GET /domestic-standing-order-consents/{ConsentId}`: Get Domestic Standing Order Consents
- `CreateDomesticStandingOrders` — `POST /domestic-standing-orders`: Create Domestic Standing Orders
- `GetDomesticStandingOrdersDomesticStandingOrderId` — `GET /domestic-standing-orders/{DomesticStandingOrderId}`: Get Domestic Standing Orders
- `GetDomesticStandingOrdersDomesticStandingOrderIdPaymentDetails` — `GET /domestic-standing-orders/{DomesticStandingOrderId}/payment-details`: Get Payment Details
- `CreateFilePaymentConsents` — `POST /file-payment-consents`: Create File Payment Consents
- `GetFilePaymentConsentsConsentId` — `GET /file-payment-consents/{ConsentId}`: Get File Payment Consents
- `GetFilePaymentConsentsConsentIdFile` — `GET /file-payment-consents/{ConsentId}/file`: Get File Payment Consents
- `CreateFilePaymentConsentsConsentIdFile` — `POST /file-payment-consents/{ConsentId}/file`: Create File Payment Consents
- `CreateFilePayments` — `POST /file-payments`: Create File Payments
- `GetFilePaymentsFilePaymentId` — `GET /file-payments/{FilePaymentId}`: Get File Payments
- `GetFilePaymentsFilePaymentIdPaymentDetails` — `GET /file-payments/{FilePaymentId}/payment-details`: Get Payment Details
- `GetFilePaymentsFilePaymentIdReportFile` — `GET /file-payments/{FilePaymentId}/report-file`: Get File Payments
- `CreateInternationalPaymentConsents` — `POST /international-payment-consents`: Create International Payment Consents

The remaining operations (international payments, scheduled payments and standing orders) are all in `SDK_ENDPOINTS` in `src/client.ts` and in `MCP_TOOLS` in `src/mcp.ts`.

## Notes

- Errors are thrown as `ApiError` with `status` and `body`; messages are redacted so tokens never leak.
- 429, 502, 503 and 504 responses are retried automatically, honouring `Retry-After`.

## Verify

Run `bun test` inside `packages/apisguru-apis-openbanking.org.uk-payment-initiation-openapi-3.1.7-openapi/`.
