# Azure API Management Identity Provider SDK

Zero-dependency TypeScript SDK and semantic MCP server generated from
`specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2018-06-2.json`
(Azure API Management, api-version `2018-06-01-preview`).

## Surface

The document defines 6 operations. All 6 are covered in both the SDK (`SDK_ENDPOINTS`) and the MCP server (`MCP_TOOLS`):

| Method | Path | Operation |
| --- | --- | --- |
| GET | `/identityProviders` | `IdentityProvider_ListByService` |
| HEAD | `/identityProviders/{identityProviderName}` | `IdentityProvider_GetEntityTag` |
| GET | `/identityProviders/{identityProviderName}` | `IdentityProvider_Get` |
| PUT | `/identityProviders/{identityProviderName}` | `IdentityProvider_CreateOrUpdate` |
| PATCH | `/identityProviders/{identityProviderName}` | `IdentityProvider_Update` |
| DELETE | `/identityProviders/{identityProviderName}` | `IdentityProvider_Delete` |

## Usage

```ts
import { createClient } from "./src/client";

const client = createClient({ token: process.env.AZURE_TOKEN ?? "" });
const providers = await client.IdentityProvider_ListByService({
  path: { subscriptionId, resourceGroupName, serviceName },
});
```

## Verification

- `tsc --noEmit` under strict TypeScript
- `bun test` (stateful mock HTTP, retry/backoff, timeout, token batching, MCP tool suites)
- Minified gzipped bundle of `src/client.ts` stays well below the 15 KB limit
