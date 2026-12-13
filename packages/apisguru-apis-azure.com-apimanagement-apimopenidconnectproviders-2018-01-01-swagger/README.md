# apisguru-apis-azure.com-apimanagement-apimopenidconnectproviders-2018-01-01-swagger

Zero-dependency TypeScript SDK + semantic MCP server for the Azure API Management OpenID Connect Provider service (api-version `2018-01-01`).

## Endpoints (100% OpenAPI parity)

| Method | Path | Operation |
| --- | --- | --- |
| GET | `.../service/{serviceName}/openidConnectProviders` | `OpenIdConnectProvider_ListByService` |
| DELETE | `.../openidConnectProviders/{opid}` | `OpenIdConnectProvider_Delete` |
| GET | `.../openidConnectProviders/{opid}` | `OpenIdConnectProvider_Get` |
| HEAD | `.../openidConnectProviders/{opid}` | `OpenIdConnectProvider_GetEntityTag` |
| PATCH | `.../openidConnectProviders/{opid}` | `OpenIdConnectProvider_Update` |
| PUT | `.../openidConnectProviders/{opid}` | `OpenIdConnectProvider_CreateOrUpdate` |

Base URL: `https://management.azure.com`

## Usage

```ts
import { createClient } from "@orchid/apisguru-apis-azure.com-apimanagement-apimopenidconnectproviders-2018-01-01-swagger";

const client = createClient({ accessToken: process.env.AZURE_TOKEN });
const providers = await client.openIdConnectProviderListByService({
  subscriptionId: "sub",
  resourceGroupName: "rg",
  serviceName: "apim",
});
```

The SDK uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`) with zero runtime npm dependencies, and includes retry/backoff for `429`/`502`/`503`/`504`, path-parameter sanitisation, and CRLF-safe headers.

## MCP server

`MCP_TOOLS` exposes one semantic tool per endpoint with strict Zod input schemas and executable handlers wired to the SDK client.

**Operations:** 6
