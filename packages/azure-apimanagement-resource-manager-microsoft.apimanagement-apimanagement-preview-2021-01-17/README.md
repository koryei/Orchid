# azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-17

Zero-dependency TypeScript SDK and semantic MCP server for the Azure API Management
Reports API (`2021-01-01-preview`), generated from
`specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-17.json`.

Server: `https://management.azure.com`

The document describes 8 operations, all of them `GET` requests under one `reports`
path. Each operation is exposed once as an SDK method and once as an MCP tool.

Common path prefix:

```
/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports
```

| Operation                  | Method | Path suffix      | SDK method                  | MCP tool                     |
| -------------------------- | ------ | ---------------- | --------------------------- | ---------------------------- |
| Reports_ListByApi          | GET    | `/byApi`         | `reportsListByApi`          | `reports_list_by_api`        |
| Reports_ListByUser         | GET    | `/byUser`        | `reportsListByUser`         | `reports_list_by_user`       |
| Reports_ListByOperation    | GET    | `/byOperation`   | `reportsListByOperation`    | `reports_list_by_operation`  |
| Reports_ListByProduct      | GET    | `/byProduct`     | `reportsListByProduct`      | `reports_list_by_product`    |
| Reports_ListByGeo          | GET    | `/byGeo`         | `reportsListByGeo`          | `reports_list_by_geo`        |
| Reports_ListBySubscription | GET    | `/bySubscription`| `reportsListBySubscription` | `reports_list_by_subscription` |
| Reports_ListByTime         | GET    | `/byTime`        | `reportsListByTime`         | `reports_list_by_time`       |
| Reports_ListByRequest      | GET    | `/byRequest`     | `reportsListByRequest`      | `reports_list_by_request`    |

Shared query parameters: `$filter` (required), `$top`, `$skip`, `$orderby`, `api-version`.
`byTime` additionally requires `interval` (ISO 8601 duration, a multiple of 15 minutes).

## Usage

```ts
import { OrchidClient } from "@orchid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-17";

const client = new OrchidClient({
  accessToken: process.env.AZURE_TOKEN,
  scope: { subscriptionId: "sub", resourceGroupName: "rg", serviceName: "apim" },
});

const byApi = await client.reportsListByApi({ filter: "timestamp ge datetime'2021-01-01'" });
```

The SDK depends only on Web Standards (`fetch`, `URL`, `Headers`, `AbortController`);
`zod` is used exclusively by the MCP server schemas.
