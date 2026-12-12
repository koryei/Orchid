---
name: apisguru-apis-azure-com-cdn-2016-10-02-swagger
description: Call the CdnManagementClient API (version 2016-10-02, 33 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cdn-2016-10-02-swagger. Use when a task mentions CdnManagementClient or operations such as CheckNameAvailability, EdgeNodesList, ListOperations.
---

# CdnManagementClient

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the CdnManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Concrete triggers, drawn from the operations this package exposes:

- "List the CDN profiles in my Azure subscription" or "in this resource group" → `profilesList`, `profilesListByResourceGroup`.
- "Create, read, update or delete a CDN profile" → `profilesCreate`, `profilesGet`, `profilesUpdate`, `profilesDelete`.
- "Create or delete an endpoint under a profile" → `endpointsCreate`, `endpointsGet`, `endpointsUpdate`, `endpointsDelete`, `endpointsListByProfile`.
- "Purge a cached file or folder from the CDN" → `endpointsPurgeContent`.
- "Pre-load content into the CDN before launch" → `endpointsLoadContent`.
- "Start or stop a CDN endpoint" → `endpointsStart`, `endpointsStop`.
- "Attach a custom domain and turn HTTPS on or off" → `customDomainsCreate`, `customDomainsGet`, `customDomainsListByEndpoint`, `customDomainsEnableCustomHttps`, `customDomainsDisableCustomHttps`, `customDomainsDelete`.
- "Check that a custom domain points at my endpoint" → `endpointsValidateCustomDomain`.
- "Is this CDN name already taken?" → `checkNameAvailability`.
- "How much CDN quota am I using?" → `listResourceUsage`, `profilesListResourceUsage`, `endpointsListResourceUsage`.
- "List or update the origins behind an endpoint" → `originsListByEndpoint`, `originsGet`, `originsUpdate`.
- "Sign me in to the CDN supplemental portal" → `profilesGenerateSsoUri`.
- "Which optimization types does this profile support?" → `profilesGetSupportedOptimizationTypes`.
- "What CDN operations exist, or where are the edge nodes?" → `listOperations`, `edgeNodesList`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cdn-2016-10-02-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cdn-2016-10-02-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: an OAuth 2.0 bearer token (`azure_auth`, scope `user_impersonation`). Pass it as `accessToken`, or as `tokenProvider` if it needs refreshing.
5. Every call needs the ARM path parameters: `subscriptionId`, and where the path has them, `resourceGroupName`, `profileName`, `endpointName`, `customDomainName` or `originName`.

```ts
import { createClient } from "@orchid/apisguru-apis-azure.com-cdn-2016-10-02-swagger";

const client = createClient({ accessToken: process.env.AZURE_ACCESS_TOKEN });
const profiles = await client.profilesList({ subscriptionId: "00000000-0000-0000-0000-000000000000" });
```

## Operations (25 of 33 shown)

- `CheckNameAvailability` — `POST /providers/Microsoft.Cdn/checkNameAvailability`: Check the availability of a resource name.
- `EdgeNodesList` — `GET /providers/Microsoft.Cdn/edgenodes`: Lists all the edge nodes of a CDN service.
- `ListOperations` — `GET /providers/Microsoft.Cdn/operations`: Lists all of the available CDN REST API operations.
- `ListResourceUsage` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/checkResourceUsage`: Check the quota and actual usage of the CDN profiles under the given subscription.
- `ProfilesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles`: Lists all of the CDN profiles within an Azure subscription.
- `ProfilesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles`: Lists all of the CDN profiles within a resource group.
- `ProfilesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}`: Gets a CDN profile with the specified profile name.
- `ProfilesCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}`: Creates a new CDN profile.
- `ProfilesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}`: Deletes an existing CDN profile.
- `ProfilesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}`: Updates an existing CDN profile.
- `ProfilesListResourceUsage` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/checkResourceUsage`: Checks the quota and actual usage of endpoints under the given CDN profile.
- `EndpointsListByProfile` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints`: Lists existing CDN endpoints.
- `EndpointsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}`: Gets an existing CDN endpoint.
- `EndpointsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}`: Creates a new CDN endpoint.
- `EndpointsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}`: Deletes an existing CDN endpoint.
- `EndpointsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}`: Updates an existing CDN endpoint.
- `EndpointsListResourceUsage` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/checkResourceUsage`: Checks the quota and usage of geo filters and custom domains under the given endpoint.
- `CustomDomainsListByEndpoint` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains`: Lists all of the existing custom domains within an endpoint.
- `CustomDomainsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}`: Gets an existing custom domain within an endpoint.
- `CustomDomainsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}`: Creates a new custom domain within an endpoint.
- `CustomDomainsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}`: Deletes an existing custom domain within an endpoint.
- `CustomDomainsDisableCustomHttps` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}/disableCustomHttps`: Disable https delivery of the custom domain.
- `CustomDomainsEnableCustomHttps` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}/enableCustomHttps`: Enable https delivery of the custom domain.
- `EndpointsLoadContent` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/load`: Pre-loads a content to CDN.
- `OriginsListByEndpoint` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins`: Lists all of the existing origins within an endpoint.

The full list, with the SDK method name for each operation, is in [`README.md`](README.md).

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cdn-2016-10-02-swagger/`.
