# apisguru-apis-azure.com-azsadmin-productpackage-2019-01-01-swagger

Zero-dependency TypeScript SDK and semantic MCP server for the Azure Stack Admin
Deployment Admin product package API (`2019-01-01`).

## Surface

| Method | Path | Operation | SDK | MCP tool |
| --- | --- | --- | --- | --- |
| GET | `/subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/productPackages` | `ProductPackages_List` | `productPackagesList` | `product_packages_list` |
| GET | `.../productPackages/{productId}` | `ProductPackages_Get` | `productPackagesGet` | `product_packages_get` |
| PUT | `.../productPackages/{productId}` | `ProductPackages_Create` | `productPackagesCreate` | `product_packages_create` |
| DELETE | `.../productPackages/{productId}` | `ProductPackages_Delete` | `productPackagesDelete` | `product_packages_delete` |

`SDK_ENDPOINTS` in `src/client.ts` and `MCP_TOOLS` in `src/mcp.ts` both cover 100% of
the OpenAPI operations. The SDK uses only `fetch`, `URL`, `Headers` and
`AbortController`, with retry/backoff for `429`/`502`/`503`/`504`, caller-signal
forwarding, per-attempt timeouts, CRLF header sanitisation and path-parameter
traversal guards.

## Usage

```ts
import { ProductPackageClient } from "./src";

const client = new ProductPackageClient({ accessToken: token });
const packages = await client.productPackagesList({ subscriptionId });
```

## Scripts

- `bun test` - unit, mock HTTP, retry, abort, and MCP handler tests
- `tsc --noEmit` - strict typecheck

**Operations:** 4
