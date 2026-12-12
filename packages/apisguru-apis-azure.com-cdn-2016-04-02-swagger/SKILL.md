---
name: apisguru-apis-azure-com-cdn-2016-04-02-swagger
description: Call the CdnManagementClient API (version 2016-04-02, 29 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cdn-2016-04-02-swagger. Use when a task mentions CdnManagementClient or operations such as NameAvailabilityCheckNameAvailability, OperationsList, ProfilesListBySubscriptionId.
---

# CdnManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CdnManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cdn-2016-04-02-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cdn-2016-04-02-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 29 shown)

- `NameAvailabilityCheckNameAvailability` — `POST /providers/Microsoft.Cdn/checkNameAvailability`: Check the availability of a resource name without creating the resource. This is needed for…
- `OperationsList` — `GET /providers/Microsoft.Cdn/operations`: Lists all of the available CDN REST API operations.
- `ProfilesListBySubscriptionId` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles`: Lists the CDN profiles within an Azure subscription.
- `ProfilesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles`: Lists the CDN profiles within a resource group.
- `ProfilesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}`: Gets a CDN profile with the specified parameters.
- `ProfilesCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}`: Creates a new CDN profile with the specified parameters.
- `ProfilesDeleteIfExists` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}`: Deletes an existing CDN profile with the specified parameters. Deleting a profile will result in…
- `ProfilesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}`: Updates an existing CDN profile with the specified parameters.
- `EndpointsListByProfile` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints`: Lists existing CDN endpoints within a profile.
- `EndpointsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}`: Gets an existing CDN endpoint with the specified parameters.
- `EndpointsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}`: Creates a new CDN endpoint with the specified parameters.
- `EndpointsDeleteIfExists` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}`: Deletes an existing CDN endpoint with the specified parameters.
- `EndpointsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}`: Updates an existing CDN endpoint with the specified parameters. Only tags and OriginHostHeader can…
- `CustomDomainsListByEndpoint` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains`: Lists the existing CDN custom domains within an endpoint.
- `CustomDomainsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}`: Gets an existing CDN custom domain within an endpoint.
- `CustomDomainsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}`: Creates a new CDN custom domain within an endpoint.
- `CustomDomainsDeleteIfExists` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}`: Deletes an existing CDN custom domain within an endpoint.
- `CustomDomainsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}`: Updates an existing CDN custom domain within an endpoint.
- `EndpointsLoadContent` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/load`: Forcibly pre-loads CDN endpoint content.
- `OriginsListByEndpoint` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins`: Lists the existing CDN origins within an endpoint.
- `OriginsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins/{originName}`: Gets an existing CDN origin within an endpoint.
- `OriginsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins/{originName}`: Creates a new CDN origin within an endpoint.
- `OriginsDeleteIfExists` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins/{originName}`: Deletes an existing CDN origin within an endpoint.
- `OriginsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins/{originName}`: Updates an existing CDN origin within an endpoint.
- `EndpointsPurgeContent` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/purge`: Forcibly purges CDN endpoint content.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cdn-2016-04-02-swagger/`.
