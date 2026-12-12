---
name: apisguru-apis-azure-com-cdn-2017-04-02-swagger
description: Call the CdnManagementClient API (version 2017-04-02, 34 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cdn-2017-04-02-swagger. Use when a task mentions CdnManagementClient, Azure CDN profiles, endpoints, origins or custom domains.
---

# CdnManagementClient

## When to use this

Use it when a task is about Azure CDN resources (profiles, endpoints, origins, custom domains) and you want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Trigger phrases that should bring you here, each with the operation that answers it:

- "list the CDN profiles in my subscription" or "in resource group X" → `profilesList`, `profilesListByResourceGroup`
- "create / update / delete a CDN profile" → `profilesCreate`, `profilesUpdate`, `profilesDelete`
- "show me the endpoints of a profile" → `endpointsListByProfile`
- "create an endpoint for my origin" or "change the endpoint settings" → `endpointsCreate`, `endpointsUpdate`
- "purge cached content" or "clear /pictures/* from the CDN" → `endpointsPurgeContent`
- "pre-load a file into the CDN" → `endpointsLoadContent`
- "stop / start the endpoint" → `endpointsStop`, `endpointsStart`
- "list or edit the origins of an endpoint" → `originsListByEndpoint`, `originsGet`, `originsUpdate`
- "add a custom domain" or "turn HTTPS on / off for a custom domain" → `customDomainsCreate`, `customDomainsEnableCustomHttps`, `customDomainsDisableCustomHttps`
- "does www.example.com point at my endpoint?" → `endpointsValidateCustomDomain`
- "is this endpoint name free?" → `checkNameAvailability`
- "how much quota am I using?" → `resourceUsageList`, `profilesListResourceUsage`, `endpointsListResourceUsage`
- "is my probe path reachable?" → `validateProbe`
- "which edge nodes / POP locations exist?" → `edgeNodesList`
- "what can I optimize this endpoint for?" → `profilesListSupportedOptimizationTypes`
- "give me the SSO link to the CDN supplemental portal" → `profilesGenerateSsoUri`
- "which CDN operations does the provider offer?" → `operationsList`

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cdn-2017-04-02-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cdn-2017-04-02-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema. Tool names are the snake_case form of the operation id, so `Profiles_Create` is `profiles_create`.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azure_auth`, Azure Active Directory implicit flow, scope `user_impersonation`). Pass `accessToken`, or a `tokenProvider` such as `OAuthTokenManager` from `src/oauth.ts` so tokens refresh once even under concurrent calls.
5. Errors: a non-2xx response throws `ApiError` with `status` and `body`. 429, 502, 503 and 504 are retried up to `maxRetries` times (default 2), honouring `Retry-After`.

## Operations (34)

Path shorthand used below: `{sub}` is `/subscriptions/{subscriptionId}`, `{rg}` adds `/resourceGroups/{resourceGroupName}`, `{profile}` adds `/providers/Microsoft.Cdn/profiles/{profileName}`, `{endpoint}` adds `/endpoints/{endpointName}`.

Provider-wide:

- `checkNameAvailability` (`CheckNameAvailability`) — `POST /providers/Microsoft.Cdn/checkNameAvailability`: check the availability of a resource name.
- `edgeNodesList` (`EdgeNodes_List`) — `GET /providers/Microsoft.Cdn/edgenodes`: global POP locations that deliver CDN content.
- `operationsList` (`Operations_List`) — `GET /providers/Microsoft.Cdn/operations`: all available CDN REST API operations.

Subscription-wide:

- `resourceUsageList` (`ResourceUsage_List`) — `POST {sub}/providers/Microsoft.Cdn/checkResourceUsage`: quota and actual usage of the profiles in a subscription.
- `profilesList` (`Profiles_List`) — `GET {sub}/providers/Microsoft.Cdn/profiles`: all profiles in a subscription.
- `validateProbe` (`ValidateProbe`) — `POST {sub}/providers/Microsoft.Cdn/validateProbe`: whether a probe path is valid and reachable.

Profiles:

- `profilesListByResourceGroup` (`Profiles_ListByResourceGroup`) — `GET {rg}/providers/Microsoft.Cdn/profiles`: all profiles in a resource group.
- `profilesGet` (`Profiles_Get`), `profilesCreate` (`Profiles_Create`, `PUT`), `profilesUpdate` (`Profiles_Update`, `PATCH`), `profilesDelete` (`Profiles_Delete`, `DELETE`) — `{profile}`: read, create, update or delete one profile. Deleting a profile also deletes its endpoints, origins and custom domains.
- `profilesListResourceUsage` (`Profiles_ListResourceUsage`) — `POST {profile}/checkResourceUsage`: quota and usage of the endpoints in a profile.
- `profilesGenerateSsoUri` (`Profiles_GenerateSsoUri`) — `POST {profile}/generateSsoUri`: a sign-in URI for the supplemental portal, which changes about every 10 minutes.
- `profilesListSupportedOptimizationTypes` (`Profiles_ListSupportedOptimizationTypes`) — `POST {profile}/getSupportedOptimizationTypes`: optimization types a new endpoint can use.

Endpoints:

- `endpointsListByProfile` (`Endpoints_ListByProfile`) — `GET {profile}/endpoints`.
- `endpointsGet` (`Endpoints_Get`), `endpointsCreate` (`Endpoints_Create`, `PUT`), `endpointsUpdate` (`Endpoints_Update`, `PATCH`), `endpointsDelete` (`Endpoints_Delete`, `DELETE`) — `{endpoint}`. After creation only tags and the origin host header can be updated.
- `endpointsListResourceUsage` (`Endpoints_ListResourceUsage`) — `POST {endpoint}/checkResourceUsage`: quota and usage of geo filters and custom domains.
- `endpointsLoadContent` (`Endpoints_LoadContent`) — `POST {endpoint}/load`: pre-load content (Verizon profiles).
- `endpointsPurgeContent` (`Endpoints_PurgeContent`) — `POST {endpoint}/purge`: remove a file or a wildcarded directory from the cache.
- `endpointsStart` (`Endpoints_Start`) and `endpointsStop` (`Endpoints_Stop`) — `POST {endpoint}/start` and `POST {endpoint}/stop`.
- `endpointsValidateCustomDomain` (`Endpoints_ValidateCustomDomain`) — `POST {endpoint}/validateCustomDomain`: check that a custom domain maps to this endpoint in DNS.

Custom domains (`{endpoint}/customDomains/{customDomainName}`):

- `customDomainsListByEndpoint` (`CustomDomains_ListByEndpoint`) — `GET`.
- `customDomainsGet` (`CustomDomains_Get`), `customDomainsCreate` (`CustomDomains_Create`, `PUT`), `customDomainsDelete` (`CustomDomains_Delete`, `DELETE`).
- `customDomainsEnableCustomHttps` (`CustomDomains_EnableCustomHttps`) and `customDomainsDisableCustomHttps` (`CustomDomains_DisableCustomHttps`) — `POST`: turn HTTPS delivery on or off.

Origins (`{endpoint}/origins/{originName}`):

- `originsListByEndpoint` (`Origins_ListByEndpoint`) — `GET {endpoint}/origins`.
- `originsGet` (`Origins_Get`), `originsUpdate` (`Origins_Update`, `PATCH`).

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cdn-2017-04-02-swagger/`.
