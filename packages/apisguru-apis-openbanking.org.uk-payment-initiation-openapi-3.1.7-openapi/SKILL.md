---
name: apisguru-apis-openbanking-org-uk-payment-initiation-openap-16904
description: Call the Payment Initiation API API (version 3.1.7, 41 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-openbanking.org.uk-payment-initiation-openapi-3.1.7-openapi. Use when a task mentions Payment Initiation API or operations such as CreateDomesticPaymentConsents, GetDomesticPaymentConsentsConsentId, GetDomesticPaymentConsentsConsentIdFundsConfirmation.
---

# Payment Initiation API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Payment Initiation API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-openbanking.org.uk-payment-initiation-openapi-3.1.7-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-openbanking.org.uk-payment-initiation-openapi-3.1.7-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://openbanking.org.uk`.
4. Authentication: OAuth 2.0 (`PSUOAuth2Security`), OAuth 2.0 (`TPPOAuth2Security`).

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

## Verify

Run `bun test` inside `packages/apisguru-apis-openbanking.org.uk-payment-initiation-openapi-3.1.7-openapi/`.
