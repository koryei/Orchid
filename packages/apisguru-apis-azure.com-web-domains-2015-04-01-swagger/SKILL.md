---
name: apisguru-apis-azure-com-web-domains-2015-04-01-swagger
description: Call the Domains API Client API (version 2015-04-01, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-web-domains-2015-04-01-swagger. Use when a task mentions Domains API Client or operations such as DomainsCheckAvailability, DomainsList, DomainsGetControlCenterSsoRequest.
---

# Domains API Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Domains API Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-web-domains-2015-04-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-web-domains-2015-04-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (15)

- `DomainsCheckAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/checkDomainAvailability`: Check if a domain is available for registration.
- `DomainsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/domains`: Get all domains in a subscription.
- `DomainsGetControlCenterSsoRequest` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/generateSsoRequest`: Generate a single sign-on request for the domain management portal.
- `DomainsListRecommendations` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/listDomainRecommendations`: Get domain name recommendations based on keywords.
- `DomainsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains`: Get all domains in a resource group.
- `DomainsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}`: Get a domain.
- `DomainsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}`: Creates or updates a domain.
- `DomainsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}`: Delete a domain.
- `DomainsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}`: Creates or updates a domain.
- `DomainsListOwnershipIdentifiers` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}/domainOwnershipIdentifiers`: Lists domain ownership identifiers.
- `DomainsGetOwnershipIdentifier` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}/domainOwnershipIdentifiers/{name}`: Get ownership identifier for domain
- `DomainsCreateOrUpdateOwnershipIdentifier` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}/domainOwnershipIdentifiers/{name}`: Creates an ownership identifier for a domain or updates identifier details for an existing identifer
- `DomainsDeleteOwnershipIdentifier` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}/domainOwnershipIdentifiers/{name}`: Delete ownership identifier for domain
- `DomainsUpdateOwnershipIdentifier` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}/domainOwnershipIdentifiers/{name}`: Creates an ownership identifier for a domain or updates identifier details for an existing identifer
- `DomainsRenew` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}/renew`: Renew a domain.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-web-domains-2015-04-01-swagger/`.
