# apisguru-apis-azure.com-hdinsight-cluster-2018-06-01-preview-swagger

Zero-dependency TypeScript SDK and semantic MCP server for the Azure HDInsight
cluster management REST surface (`api-version 2018-06-01-preview`).

This package covers all 10 operations in the OpenAPI document.

- `src/client.ts` — pure Web Standards client (`fetch`, `URL`, `Headers`,
  `AbortController`) with retry/backoff on `429`/`502`/`503`, `Retry-After`
  handling, request timeouts, and a single-flight async token provider.
  Exports `SDK_ENDPOINTS` covering every `(METHOD, path)` in the OpenAPI spec.
- `src/mcp.ts` — semantic MCP tool definitions with strict Zod input schemas and
  executable handlers wired to the SDK. Exports `MCP_TOOLS`.
- `src/index.ts` — re-exports.

```ts
import { createClient, createMcpServer } from "./src/index";

const client = createClient({ token });
const clusters = await client.Clusters_List({ path: { subscriptionId } });

const server = createMcpServer({ token });
await server.callTool("hdinsight_clusters_resize", {
  path: { subscriptionId, resourceGroupName, clusterName, roleName: "workernode" },
  body: { targetInstanceCount: 8 },
});
```

Run `bun test` for the mock HTTP suite and `tsc --noEmit` for the strict typecheck.
