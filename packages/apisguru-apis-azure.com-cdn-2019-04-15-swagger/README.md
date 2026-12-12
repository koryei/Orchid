# CdnManagementClient

<!-- orchid-docs: polished -->

> Use these APIs to manage Azure CDN resources through the Azure Resource Manager. Keep every request to these resources secure.

A CDN (content delivery network) copies your files to edge servers near users. Azure CDN is managed through Azure Resource Manager, and CdnManagementClient is the API that creates and changes its profiles, endpoints, origins and custom domains. This package is a small TypeScript client for that API, made by [Orchid](../../README.md) from the OpenAPI document `specs/valid/apisguru-apis-azure.com-cdn-2019-04-15-swagger.json`.

| | |
|---|---|
| **Package** | `apisguru-apis-azure.com-cdn-2019-04-15-swagger` |
| **API version** | `2019-04-15` |
| **Operations** | 35 |
| **Base URL** | `https://management.azure.com` |
| **Authentication** | OAuth 2.0 bearer token (`azure_auth` in the spec, Azure Active Directory, scope `user_impersonation`) |

## What is in this package

Two ways to call the same API:

- `src/client.ts` — a zero-dependency TypeScript SDK (software development kit) built only on web standards: `fetch`, `URL`, `Headers` and `AbortController`. It exports `OrchidClient`, `createClient`, `ApiError`, `SDK_ENDPOINTS` and the types of every request and response body.
- `src/mcp.ts` — a Model Context Protocol (MCP) server, the tool interface that lets an AI assistant call the API. It exports `MCP_TOOLS`, `MCP_SERVER`, `createMcpTools` and `createMcpServer`. Each tool has a strict Zod input schema and a handler that calls the SDK.
- `src/refresh.ts` — `singleFlightToken`, a helper that lets concurrent requests share one token refresh.
- `src/index.ts` — re-exports the SDK, the MCP server and the token helper.
- `test/sdk.test.ts` — mock-HTTP tests for the SDK methods and the MCP tool handlers.

`SDK_ENDPOINTS` holds one entry for every OpenAPI operation, with its method, path template and operation id. `MCP_TOOLS` holds the same 35 operations as MCP tools.

## Quick start

`OrchidClient` sends the bearer token, the `api-version` query parameter and JSON bodies for you. Every operation is a method on the client, and every path parameter is passed as a field of the first argument.

```ts
import { ApiError, OrchidClient, SDK_ENDPOINTS } from "@orchid/apisguru-apis-azure.com-cdn-2019-04-15-swagger";

// The token may be a string or a function. The client calls the function
// before each request, so it always sends a fresh one.
const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });

// List the CDN profiles of a subscription.
const profiles = await client.profilesList({
  subscriptionId: "00000000-0000-0000-0000-000000000000",
});

for (const profile of profiles.value ?? []) {
  console.log(profile.name, profile.sku.name);
}

// Remove one cached file from an endpoint.
await client.endpointsPurgeContent(
  {
    subscriptionId: "00000000-0000-0000-0000-000000000000",
    resourceGroupName: "my-resource-group",
    profileName: "my-profile",
    endpointName: "my-endpoint",
  },
  { contentPaths: ["/pictures/city.png"] }
);

// SDK_ENDPOINTS lists every operation: method, path template and operation id.
console.log(SDK_ENDPOINTS.length); // 35

// Failed calls throw ApiError, which carries the HTTP status and the parsed body.
try {
  await client.profilesGet({
    subscriptionId: "00000000-0000-0000-0000-000000000000",
    resourceGroupName: "my-resource-group",
    profileName: "my-profile",
  });
} catch (error) {
  if (error instanceof ApiError) {
    console.error(error.status, error.body);
  }
}
```

The constructor accepts `baseUrl`, `apiVersion`, `headers`, `timeoutMs`, `maxRetries`, `baseDelayMs` and `fetch` as well, which is handy for tests. `createClient(options)` is a shortcut for `new OrchidClient(options)`.

## Operations (35)

Every row is one entry of `SDK_ENDPOINTS`; the SDK method is on `OrchidClient`, and the operation id is the one in the OpenAPI document.

| Method | Path | SDK method (operation id) | What it does |
|---|---|---|---|
| `POST` | `/providers/Microsoft.Cdn/checkNameAvailability` | `checkNameAvailability` (`CheckNameAvailability`) | Check whether a globally unique resource name, such as a CDN endpoint name, is free. |
| `GET` | `/providers/Microsoft.Cdn/edgenodes` | `edgeNodesList` (`EdgeNodes_List`) | List the global Point of Presence (POP) edge nodes that deliver CDN content. |
| `GET` | `/providers/Microsoft.Cdn/operations` | `operationsList` (`Operations_List`) | List all available CDN REST API operations. |
| `POST` | `/subscriptions/{subscriptionId}/providers/Microsoft.Cdn/checkNameAvailability` | `checkNameAvailabilityWithSubscription` (`CheckNameAvailabilityWithSubscription`) | Check whether a globally unique resource name is free, within a subscription. |
| `POST` | `/subscriptions/{subscriptionId}/providers/Microsoft.Cdn/checkResourceUsage` | `resourceUsageList` (`ResourceUsage_List`) | Check the quota and actual usage of the CDN profiles in a subscription. |
| `GET` | `/subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles` | `profilesList` (`Profiles_List`) | List all CDN profiles in an Azure subscription. |
| `POST` | `/subscriptions/{subscriptionId}/providers/Microsoft.Cdn/validateProbe` | `validateProbe` (`ValidateProbe`) | Check that a probe path is valid and that the file can be reached. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles` | `profilesListByResourceGroup` (`Profiles_ListByResourceGroup`) | List all CDN profiles in a resource group. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}` | `profilesGet` (`Profiles_Get`) | Get one CDN profile by name. |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}` | `profilesCreate` (`Profiles_Create`) | Create a CDN profile. |
| `DELETE` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}` | `profilesDelete` (`Profiles_Delete`) | Delete a profile and all of its endpoints, origins and custom domains. |
| `PATCH` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}` | `profilesUpdate` (`Profiles_Update`) | Update the tags of an existing CDN profile. |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/checkResourceUsage` | `profilesListResourceUsage` (`Profiles_ListResourceUsage`) | Check the quota and actual usage of the endpoints under a profile. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints` | `endpointsListByProfile` (`Endpoints_ListByProfile`) | List the existing CDN endpoints of a profile. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}` | `endpointsGet` (`Endpoints_Get`) | Get one CDN endpoint. |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}` | `endpointsCreate` (`Endpoints_Create`) | Create a CDN endpoint. |
| `DELETE` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}` | `endpointsDelete` (`Endpoints_Delete`) | Delete a CDN endpoint. |
| `PATCH` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}` | `endpointsUpdate` (`Endpoints_Update`) | Update the tags or origin host header of an endpoint. |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/checkResourceUsage` | `endpointsListResourceUsage` (`Endpoints_ListResourceUsage`) | Check the quota and usage of geo filters and custom domains under an endpoint. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains` | `customDomainsListByEndpoint` (`CustomDomains_ListByEndpoint`) | List the existing custom domains of an endpoint. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}` | `customDomainsGet` (`CustomDomains_Get`) | Get one custom domain. |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}` | `customDomainsCreate` (`CustomDomains_Create`) | Create a custom domain within an endpoint. |
| `DELETE` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}` | `customDomainsDelete` (`CustomDomains_Delete`) | Delete a custom domain. |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}/disableCustomHttps` | `customDomainsDisableCustomHttps` (`CustomDomains_DisableCustomHttps`) | Turn off HTTPS delivery for a custom domain. |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}/enableCustomHttps` | `customDomainsEnableCustomHttps` (`CustomDomains_EnableCustomHttps`) | Turn on HTTPS for a custom domain, with a CDN-managed or a Key Vault certificate. |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/load` | `endpointsLoadContent` (`Endpoints_LoadContent`) | Pre-load content into the CDN; available for Verizon profiles. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins` | `originsListByEndpoint` (`Origins_ListByEndpoint`) | List the existing origins of an endpoint. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins/{originName}` | `originsGet` (`Origins_Get`) | Get one origin. |
| `PATCH` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins/{originName}` | `originsUpdate` (`Origins_Update`) | Update an origin. |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/purge` | `endpointsPurgeContent` (`Endpoints_PurgeContent`) | Remove content from the CDN. |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/start` | `endpointsStart` (`Endpoints_Start`) | Start an endpoint that is stopped. |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/stop` | `endpointsStop` (`Endpoints_Stop`) | Stop a running endpoint. |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/validateCustomDomain` | `endpointsValidateCustomDomain` (`Endpoints_ValidateCustomDomain`) | Check that a custom domain maps to the correct endpoint in DNS. |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/generateSsoUri` | `profilesGenerateSsoUri` (`Profiles_GenerateSsoUri`) | Generate the single sign-on URI of the CDN supplemental portal. |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/getSupportedOptimizationTypes` | `profilesListSupportedOptimizationTypes` (`Profiles_ListSupportedOptimizationTypes`) | List the optimization types the current profile supports. |

## Check it yourself

From this folder, run the tests with `bun test`. The same checks run for every package before Orchid accepts it.

See also: [`SKILL.md`](SKILL.md) (a short guide written for AI assistants) and the [package catalog](../../CATALOG.md).
