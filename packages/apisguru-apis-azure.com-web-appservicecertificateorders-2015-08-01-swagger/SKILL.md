---
name: apisguru-apis-azure-com-web-appservicecertificateorders-20-d119c
description: Call the AppServiceCertificateOrders API Client API (version 2015-08-01, 20 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-web-appservicecertificateorders-2015-08-01-swagger. Use when a task mentions AppServiceCertificateOrders API Client or operations such as AppServiceCertificateOrdersList, AppServiceCertificateOrdersValidatePurchaseInformation, AppServiceCertificateOrdersListByResourceGroup.
---

# AppServiceCertificateOrders API Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AppServiceCertificateOrders API Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-web-appservicecertificateorders-2015-08-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-web-appservicecertificateorders-2015-08-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (20)

- `AppServiceCertificateOrdersList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.CertificateRegistration/certificateOrders`: List all certificate orders in a subscription.
- `AppServiceCertificateOrdersValidatePurchaseInformation` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.CertificateRegistration/validateCertificateRegistrationInformation`: Validate information for a certificate order.
- `AppServiceCertificateOrdersListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders`: Get certificate orders in a resource group.
- `AppServiceCertificateOrdersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}`: Get a certificate order.
- `AppServiceCertificateOrdersCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}`: Create or update a certificate purchase order.
- `AppServiceCertificateOrdersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}`: Delete an existing certificate order.
- `AppServiceCertificateOrdersUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}`: Create or update a certificate purchase order.
- `AppServiceCertificateOrdersListCertificates` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/certificates`: List all certificates associated with a certificate order.
- `AppServiceCertificateOrdersGetCertificate` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/certificates/{name}`: Get the certificate associated with a certificate order.
- `AppServiceCertificateOrdersCreateOrUpdateCertificate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/certificates/{name}`: Creates or updates a certificate and associates with key vault secret.
- `AppServiceCertificateOrdersDeleteCertificate` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/certificates/{name}`: Delete the certificate associated with a certificate order.
- `AppServiceCertificateOrdersUpdateCertificate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/certificates/{name}`: Creates or updates a certificate and associates with key vault secret.
- `AppServiceCertificateOrdersReissue` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/reissue`: Reissue an existing certificate order.
- `AppServiceCertificateOrdersRenew` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/renew`: Renew an existing certificate order.
- `AppServiceCertificateOrdersResendEmail` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/resendEmail`: Resend certificate email.
- `AppServiceCertificateOrdersResendRequestEmails` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/resendRequestEmails`: Verify domain ownership for this certificate order.
- `AppServiceCertificateOrdersRetrieveSiteSeal` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/retrieveSiteSeal`: Verify domain ownership for this certificate order.
- `AppServiceCertificateOrdersVerifyDomainOwnership` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/verifyDomainOwnership`: Verify domain ownership for this certificate order.
- `AppServiceCertificateOrdersRetrieveCertificateActions` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{name}/retrieveCertificateActions`: Retrieve the list of certificate actions.
- `AppServiceCertificateOrdersRetrieveCertificateEmailHistory` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{name}/retrieveEmailHistory`: Retrieve email history.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-web-appservicecertificateorders-2015-08-01-swagger/`.
