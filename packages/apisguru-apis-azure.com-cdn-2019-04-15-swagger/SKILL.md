---
name: apisguru-apis-azure-com-cdn-2019-04-15-swagger
description: Call the CdnManagementClient API (Azure CDN, version 2019-04-15, 35 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cdn-2019-04-15-swagger. Use when a task mentions Azure CDN, a CDN profile or endpoint, an origin, a custom domain, or operations such as Profiles_List, Endpoints_PurgeContent and CustomDomains_EnableCustomHttps.
---

# CdnManagementClient

<!-- orchid-docs: polished -->

## When to use this

Use this package when a task is about managing Azure CDN resources (profiles, endpoints, origins and custom domains) through the Azure Resource Manager REST API, and you want a typed client or ready-made MCP tools instead of writing HTTP calls by hand.

Trigger phrases drawn from the API's real operations:

- "List the CDN profiles in my subscription" or "…in this resource group" → `profilesList`, `profilesListByResourceGroup`.
- "Create, read, update or delete a CDN profile" → `profilesCreate`, `profilesGet`, `profilesUpdate`, `profilesDelete`.
- "Is this CDN endpoint name free?" → `checkNameAvailability`, `checkNameAvailabilityWithSubscription`.
- "How much of my CDN quota am I using?" → `resourceUsageList`, `profilesListResourceUsage`, `endpointsListResourceUsage`.
- "List, create, update or delete the endpoints of a profile" → `endpointsListByProfile`, `endpointsCreate`, `endpointsGet`, `endpointsUpdate`, `endpointsDelete`.
- "Start or stop an endpoint" → `endpointsStart`, `endpointsStop`.
- "Purge a cached file or folder" → `endpointsPurgeContent`; "pre-load content into the CDN" → `endpointsLoadContent`.
- "List, get or update an origin" → `originsListByEndpoint`, `originsGet`, `originsUpdate`.
- "Attach a custom domain, or turn HTTPS on or off for it" → `customDomainsCreate`, `customDomainsGet`, `customDomainsListByEndpoint`, `customDomainsDelete`, `customDomainsEnableCustomHttps`, `customDomainsDisableCustomHttps`.
- "Does this custom domain point at my endpoint?" → `endpointsValidateCustomDomain`; "is this probe path reachable?" → `validateProbe`.
- "Open the CDN supplemental portal" → `profilesGenerateSsoUri`; "which optimization types can this profile use?" → `profilesListSupportedOptimizationTypes`.
- "Which edge nodes / POP locations serve CDN traffic?" → `edgeNodesList`; "what operations does the CDN API offer?" → `operationsList`.

Do not use it for Azure Front Door or other Azure services: this package only covers the CDN resource provider described by the `2019-04-15` OpenAPI document.

## How to use it

1. SDK: the client lives in `src/client.ts`. `SDK_ENDPOINTS` lists all 35 operations (method, path template, operation id), and each one is a method on `OrchidClient`.
2. MCP: the tools live in `src/mcp.ts`. `MCP_TOOLS` has one tool per operation, with a strict Zod input schema and a handler that calls the SDK. `MCP_SERVER.callTool(name, input)` runs one by name.
3. Base URL: `https://management.azure.com`. The client appends the path template and the `api-version=2019-04-15` query parameter.
4. Authentication: OAuth 2.0. Pass an Azure AD access token as `accessToken`, as a string or as a function that returns one; the client sends it as `Authorization: Bearer <token>`.
5. Path parameters (`subscriptionId`, `resourceGroupName`, `profileName`, `endpointName`, `customDomainName`, `originName`) are fields of the first argument, for example `client.endpointsGet({ subscriptionId, resourceGroupName, profileName, endpointName })`.
6. Responses that change a resource asynchronously may come back as `202 Accepted` with no body; the SDK then resolves to `undefined`. Errors are thrown as `ApiError` with `status` and `body`.
7. `singleFlightToken` in `src/refresh.ts` wraps a token provider so concurrent requests share one refresh.

## Operations

All 35 operations are available. The full table with every method, path and SDK method name is in [`README.md`](README.md). A few examples:

- `profilesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles`: lists all CDN profiles within an Azure subscription.
- `endpointsPurgeContent` — `POST .../profiles/{profileName}/endpoints/{endpointName}/purge`: removes content from the CDN.
- `customDomainsEnableCustomHttps` — `POST .../customDomains/{customDomainName}/enableCustomHttps`: enables HTTPS delivery of the custom domain.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cdn-2019-04-15-swagger/`.
