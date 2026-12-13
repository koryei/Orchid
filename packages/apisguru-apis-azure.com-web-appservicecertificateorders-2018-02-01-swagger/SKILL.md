---
name: apisguru-apis-azure-com-web-appservicecertificateorders-20-71b90
description: Call the AppServiceCertificateOrders API Client API (version 2018-02-01, 20 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-web-appservicecertificateorders-2018-02-01-swagger. Use when a task mentions AppServiceCertificateOrders API Client or operations such as AppServiceCertificateOrdersList, AppServiceCertificateOrdersValidatePurchaseInformation, AppServiceCertificateOrdersListByResourceGroup.
---

# AppServiceCertificateOrders API Client

<!-- orchid-docs: polished -->

## When to use this

Use it when a task is about Azure App Service certificate orders: buying, renewing, reissuing, reading or deleting an SSL certificate order, or working with the certificates stored in Azure Key Vault for that order. Reach for it when the user says things like:

- "List my certificate orders" or "show the certificate orders in this resource group".
- "Create a certificate order", "update the auto-renew flag", or "delete this certificate order".
- "Renew" or "reissue" a certificate order.
- "Verify domain ownership" or "resend the domain validation email".
- "Get the site seal HTML" for a site.
- "Show the certificate actions" or "the email history" of an order.
- "List the certificates of an order", or "attach this certificate to a Key Vault secret".
- "Check this purchase information before I order a certificate".

Prefer it over hand-written HTTP calls when a task needs typed inputs and outputs, retries or error details for this API. Do not use it for other Azure services, and do not use it to sign in to Azure: it takes an access token that you obtain separately.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-web-appservicecertificateorders-2018-02-01-swagger/src/client.ts`. Create it with `new OrchidClient({ accessToken })` or `createClient({ accessToken })`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-web-appservicecertificateorders-2018-02-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `MCP_SERVER.callTool(name, input)` runs one.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`, scheme `azure_auth`, scope `user_impersonation`). Pass the bearer token as `accessToken`.
5. Every path needs `subscriptionId`; most also need `resourceGroupName` and `certificateOrderName`, and the certificate operations need `name` too.

## Operations (20)

- `AppServiceCertificateOrdersList` (`appServiceCertificateOrdersList`) — `GET /subscriptions/{subscriptionId}/providers/Microsoft.CertificateRegistration/certificateOrders`: List all certificate orders in a subscription.
- `AppServiceCertificateOrdersValidatePurchaseInformation` (`appServiceCertificateOrdersValidatePurchaseInformation`) — `POST /subscriptions/{subscriptionId}/providers/Microsoft.CertificateRegistration/validateCertificateRegistrationInformation`: Validate information for a certificate order.
- `AppServiceCertificateOrdersListByResourceGroup` (`appServiceCertificateOrdersListByResourceGroup`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders`: Get certificate orders in a resource group.
- `AppServiceCertificateOrdersGet` (`appServiceCertificateOrdersGet`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}`: Get a certificate order.
- `AppServiceCertificateOrdersCreateOrUpdate` (`appServiceCertificateOrdersCreateOrUpdate`) — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}`: Create or update a certificate purchase order.
- `AppServiceCertificateOrdersDelete` (`appServiceCertificateOrdersDelete`) — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}`: Delete an existing certificate order.
- `AppServiceCertificateOrdersUpdate` (`appServiceCertificateOrdersUpdate`) — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}`: Create or update a certificate purchase order.
- `AppServiceCertificateOrdersListCertificates` (`appServiceCertificateOrdersListCertificates`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/certificates`: List all certificates associated with a certificate order.
- `AppServiceCertificateOrdersGetCertificate` (`appServiceCertificateOrdersGetCertificate`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/certificates/{name}`: Get the certificate associated with a certificate order.
- `AppServiceCertificateOrdersCreateOrUpdateCertificate` (`appServiceCertificateOrdersCreateOrUpdateCertificate`) — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/certificates/{name}`: Creates or updates a certificate and associates with key vault secret.
- `AppServiceCertificateOrdersDeleteCertificate` (`appServiceCertificateOrdersDeleteCertificate`) — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/certificates/{name}`: Delete the certificate associated with a certificate order.
- `AppServiceCertificateOrdersUpdateCertificate` (`appServiceCertificateOrdersUpdateCertificate`) — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/certificates/{name}`: Creates or updates a certificate and associates with key vault secret.
- `AppServiceCertificateOrdersReissue` (`appServiceCertificateOrdersReissue`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/reissue`: Reissue an existing certificate order.
- `AppServiceCertificateOrdersRenew` (`appServiceCertificateOrdersRenew`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/renew`: Renew an existing certificate order.
- `AppServiceCertificateOrdersResendEmail` (`appServiceCertificateOrdersResendEmail`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/resendEmail`: Resend certificate email.
- `AppServiceCertificateOrdersResendRequestEmails` (`appServiceCertificateOrdersResendRequestEmails`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/resendRequestEmails`: Verify domain ownership for this certificate order.
- `AppServiceCertificateOrdersRetrieveSiteSeal` (`appServiceCertificateOrdersRetrieveSiteSeal`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/retrieveSiteSeal`: Verify domain ownership for this certificate order.
- `AppServiceCertificateOrdersVerifyDomainOwnership` (`appServiceCertificateOrdersVerifyDomainOwnership`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/verifyDomainOwnership`: Verify domain ownership for this certificate order.
- `AppServiceCertificateOrdersRetrieveCertificateActions` (`appServiceCertificateOrdersRetrieveCertificateActions`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{name}/retrieveCertificateActions`: Retrieve the list of certificate actions.
- `AppServiceCertificateOrdersRetrieveCertificateEmailHistory` (`appServiceCertificateOrdersRetrieveCertificateEmailHistory`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{name}/retrieveEmailHistory`: Retrieve email history.

The MCP tool names are the operation ids in snake case, for example `app_service_certificate_orders_list` or `app_service_certificate_orders_retrieve_site_seal`.

## Outputs to expect

- List and create/update calls return Azure resources: `value` arrays with a `nextLink` for the list calls, an order object for the order calls, and a certificate resource for the certificate calls.
- `retrieveCertificateActions` and `retrieveEmailHistory` return arrays.
- `retrieveSiteSeal` returns `{ html }`.
- Delete, renew, reissue, resend, validate and verify calls return no body, so the SDK resolves to `undefined`.
- Failures throw `ApiError` with `status` and `body`; MCP tools return `{ isError: true }` with the message instead.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-web-appservicecertificateorders-2018-02-01-swagger/`.
