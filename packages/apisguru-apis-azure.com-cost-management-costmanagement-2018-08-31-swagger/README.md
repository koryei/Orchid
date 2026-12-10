# apisguru-apis-azure.com-cost-management-costmanagement-2018-08-31-swagger

Zero-dependency TypeScript SDK and semantic MCP server for the Azure Cost Management API (2018-08-31).

## Usage

```ts
import { OrchidClient } from "./src/client";

const client = new OrchidClient();
const dimensions = await client.listDimensionsBySubscription("00000000-0000-0000-0000-000000000000");
```

Every one of the 13 OpenAPI operations is exposed both as a typed SDK method
(`SDK_ENDPOINTS`) and as an MCP tool with a strict Zod schema (`MCP_TOOLS`).
