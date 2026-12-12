---
name: apisguru-apis-azure-com-cdn-2016-10-02-swagger
description: Call the CdnManagementClient API (version 2016-10-02, 33 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cdn-2016-10-02-swagger. Use when a task mentions CdnManagementClient or operations such as CheckNameAvailability, EdgeNodesList, ListOperations.
---

# CdnManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CdnManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cdn-2016-10-02-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cdn-2016-10-02-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 33 shown)

- `CheckNameAvailability` — `POST /providers/Microsoft.Cdn/checkNameAvailability`: Check the availability of a resource name.
- `EdgeNodesList` — `GET /providers/Microsoft.Cdn/edgenodes`: Lists all the edge nodes of a CDN service.
- `ListOperations` — `GET /providers/Microsoft.Cdn/operations`: Lists all of the available CDN REST API operations.
- `ListResourceUsage` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/checkResourceUsage`: Check the quota and actual usage of the CDN profiles under the given subscription.
- `ProfilesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles`: Lists all of the CDN profiles within an Azure subscription.
- `ProfilesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles`: Lists all of the CDN profiles within a resource group.
- `ProfilesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}`: Gets a CDN profile with the specified profile name under the specified subscription and resource…
- `ProfilesCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}`: Creates a new CDN profile with a profile name under the specified subscription and resource group.
- `ProfilesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}`: Deletes an existing CDN profile with the specified parameters.
- `ProfilesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}`: Updates an existing CDN profile with the specified profile name under the specified subscription…
- `ProfilesListResourceUsage` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/checkResourceUsage`: Checks the quota and actual usage of endpoints under the given CDN profile.
- `EndpointsListByProfile` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints`: Lists existing CDN endpoints.
- `EndpointsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}`: Gets an existing CDN endpoint with the specified endpoint name under the specified subscription…
- `EndpointsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}`: Creates a new CDN endpoint with the specified endpoint name under the specified subscription…
- `EndpointsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}`: Deletes an existing CDN endpoint with the specified endpoint name under the specified…
- `EndpointsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}`: Updates an existing CDN endpoint with the specified endpoint name under the specified…
- `EndpointsListResourceUsage` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/checkResourceUsage`: Checks the quota and usage of geo filters and custom domains under the given endpoint.
- `CustomDomainsListByEndpoint` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains`: Lists all of the existing custom domains within an endpoint.
- `CustomDomainsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}`: Gets an existing custom domain within an endpoint.
- `CustomDomainsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}`: Creates a new custom domain within an endpoint.
- `CustomDomainsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}`: Deletes an existing custom domain within an endpoint.
- `CustomDomainsDisableCustomHttps` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}/disableCustomHttps`: Disable https delivery of the custom domain.
- `CustomDomainsEnableCustomHttps` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}/enableCustomHttps`: Enable https delivery of the custom domain.
- `EndpointsLoadContent` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/load`: Pre-loads a content to CDN.
- `OriginsListByEndpoint` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins`: Lists all of the existing origins within an endpoint.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cdn-2016-10-02-swagger/`.
