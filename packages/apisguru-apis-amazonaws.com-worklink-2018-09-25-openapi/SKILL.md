---
name: apisguru-apis-amazonaws-com-worklink-2018-09-25-openapi
description: Call the Amazon WorkLink API (version 2018-09-25, 33 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-worklink-2018-09-25-openapi. Use when a task mentions Amazon WorkLink or operations such as AssociateDomain, AssociateWebsiteAuthorizationProvider, AssociateWebsiteCertificateAuthority.
---

# Amazon WorkLink

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon WorkLink API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-worklink-2018-09-25-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-worklink-2018-09-25-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://worklink.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 33 shown)

- `AssociateDomain` — `POST /associateDomain`: Specifies a domain to be associated to Amazon WorkLink.
- `AssociateWebsiteAuthorizationProvider` — `POST /associateWebsiteAuthorizationProvider`: Associates a website authorization provider with a specified fleet.
- `AssociateWebsiteCertificateAuthority` — `POST /associateWebsiteCertificateAuthority`: Imports the root certificate of a certificate authority (CA) used to obtain TLS certificates used…
- `CreateFleet` — `POST /createFleet`: Creates a fleet.
- `DeleteFleet` — `POST /deleteFleet`: Deletes a fleet.
- `DescribeAuditStreamConfiguration` — `POST /describeAuditStreamConfiguration`: Describes the configuration for delivering audit streams to the customer account.
- `DescribeCompanyNetworkConfiguration` — `POST /describeCompanyNetworkConfiguration`: Describes the networking configuration to access the internal websites associated with the…
- `DescribeDevice` — `POST /describeDevice`: Provides information about a user's device.
- `DescribeDevicePolicyConfiguration` — `POST /describeDevicePolicyConfiguration`: Describes the device policy configuration for the specified fleet.
- `DescribeDomain` — `POST /describeDomain`: Provides information about the domain.
- `DescribeFleetMetadata` — `POST /describeFleetMetadata`: Provides basic information for the specified fleet, excluding identity provider, networking, and…
- `DescribeIdentityProviderConfiguration` — `POST /describeIdentityProviderConfiguration`: Describes the identity provider configuration of the specified fleet.
- `DescribeWebsiteCertificateAuthority` — `POST /describeWebsiteCertificateAuthority`: Provides information about the certificate authority.
- `DisassociateDomain` — `POST /disassociateDomain`: Disassociates a domain from Amazon WorkLink.
- `DisassociateWebsiteAuthorizationProvider` — `POST /disassociateWebsiteAuthorizationProvider`: Disassociates a website authorization provider from a specified fleet.
- `DisassociateWebsiteCertificateAuthority` — `POST /disassociateWebsiteCertificateAuthority`: Removes a certificate authority (CA).
- `ListDevices` — `POST /listDevices`: Retrieves a list of devices registered with the specified fleet.
- `ListDomains` — `POST /listDomains`: Retrieves a list of domains associated to a specified fleet.
- `ListFleets` — `POST /listFleets`: Retrieves a list of fleets for the current account and Region.
- `ListTagsForResource` — `GET /tags/{ResourceArn}`: Retrieves a list of tags for the specified resource.
- `TagResource` — `POST /tags/{ResourceArn}`: Adds or overwrites one or more tags for the specified resource, such as a fleet.
- `ListWebsiteAuthorizationProviders` — `POST /listWebsiteAuthorizationProviders`: Retrieves a list of website authorization providers associated with a specified fleet.
- `ListWebsiteCertificateAuthorities` — `POST /listWebsiteCertificateAuthorities`: Retrieves a list of certificate authorities added for the current account and Region.
- `RestoreDomainAccess` — `POST /restoreDomainAccess`: Moves a domain to ACTIVE status if it was in the INACTIVE status.
- `RevokeDomainAccess` — `POST /revokeDomainAccess`: Moves a domain to INACTIVE status if it was in the ACTIVE status.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-worklink-2018-09-25-openapi/`.
