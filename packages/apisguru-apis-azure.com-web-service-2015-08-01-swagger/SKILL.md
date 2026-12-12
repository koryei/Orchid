---
name: apisguru-apis-azure-com-web-service-2015-08-01-swagger
description: Call the WebSite Management Client API (version 2015-08-01, 295 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-web-service-2015-08-01-swagger. Use when a task mentions WebSite Management Client or operations such as ProviderGetPublishingUser, ProviderUpdatePublishingUser, ProviderGetSourceControls.
---

# WebSite Management Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the WebSite Management Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-web-service-2015-08-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-web-service-2015-08-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 295 shown)

- `ProviderGetPublishingUser` — `GET /providers/Microsoft.Web/publishingUsers/web`: Gets publishing user
- `ProviderUpdatePublishingUser` — `PUT /providers/Microsoft.Web/publishingUsers/web`: Updates publishing user
- `ProviderGetSourceControls` — `GET /providers/Microsoft.Web/sourcecontrols`: Gets the source controls available for Azure websites
- `ProviderGetSourceControl` — `GET /providers/Microsoft.Web/sourcecontrols/{sourceControlType}`: Gets source control token
- `ProviderUpdateSourceControl` — `PUT /providers/Microsoft.Web/sourcecontrols/{sourceControlType}`: Updates source control token
- `GlobalCertificateOrderGetAllCertificateOrders` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.CertificateRegistration/certificateOrders`: Lists all domains in a subscription
- `GlobalCertificateOrderValidateCertificatePurchaseInformation` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.CertificateRegistration/validateCertificateRegistrationInformation`: Validate certificate purchase information
- `GlobalDomainRegistrationCheckDomainAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/checkDomainAvailability`: Checks if a domain is available for registration
- `GlobalDomainRegistrationGetAllDomains` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/domains`: Lists all domains in a subscription
- `GlobalDomainRegistrationGetDomainControlCenterSsoRequest` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/generateSsoRequest`: Generates a single sign on request for domain management portal
- `GlobalDomainRegistrationListDomainRecommendations` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/listDomainRecommendations`: Lists domain recommendations based on keywords
- `TopLevelDomainsGetGetTopLevelDomains` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/topLevelDomains`: Lists all top level domains supported for registration
- `TopLevelDomainsGetTopLevelDomain` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/topLevelDomains/{name}`: Gets details of a top level domain
- `TopLevelDomainsListTopLevelDomainAgreements` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/topLevelDomains/{name}/listAgreements`: Lists legal agreements that user needs to accept before purchasing domain
- `GlobalDomainRegistrationValidateDomainPurchaseInformation` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/validateDomainRegistrationInformation`: Validates domain registration information
- `GlobalGetAllCertificates` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/certificates`: Get all certificates for a subscription
- `GlobalCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Web/checknameavailability`: Check if resource name is available
- `GlobalGetAllClassicMobileServices` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/classicMobileServices`: Gets all mobile services for a subscription
- `GlobalGetSubscriptionGeoRegions` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/geoRegions`: Gets list of available geo regions
- `GlobalGetAllHostingEnvironments` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/hostingEnvironments`: Gets all hostingEnvironments (App Service Environment) for a subscription
- `GlobalIsHostingEnvironmentNameAvailable` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/ishostingenvironmentnameavailable`: Whether hosting environment name is available
- `GlobalIsHostingEnvironmentWithLegacyNameAvailable` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/ishostingenvironmentnameavailable/{name}`: Whether hosting environment name is available
- `GlobalGetAllManagedHostingEnvironments` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/managedHostingEnvironments`: Gets all managed hosting environments for a subscription
- `GlobalListPremierAddOnOffers` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/premieraddonoffers`: List premier add on offers
- `GlobalGetSubscriptionPublishingCredentials` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/publishingCredentials`: Gets publishing credentials for the subscription owner

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-web-service-2015-08-01-swagger/`.
