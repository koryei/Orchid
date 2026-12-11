import { CatalogClient, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

/**
 * Deterministic micro-benchmark over real SDK and MCP dispatch paths.
 *
 * Every iteration builds a request (path templating, query encoding, header
 * assembly) and runs it through a zero-latency in-memory fetch, plus an MCP
 * tool schema validation and handler dispatch. The last stdout line is the
 * machine-readable metric: {"opsPerSec": N, "iterations": M}.
 */

const ITERATIONS = 12000;

const okFetch: FetchLike = async () =>
  new Response('{"value":[{"databaseName":"master"}]}', {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

async function run(): Promise<number> {
  const client = new CatalogClient({ fetch: okFetch, accountName: "benchacct", token: "bench-token" });
  const tools = createMcpTools(client);
  const listTool = tools.find((tool) => tool.operationId === "Catalog_ListDatabases");
  const getTool = tools.find((tool) => tool.operationId === "Catalog_GetTable");
  const createTool = tools.find((tool) => tool.operationId === "Catalog_CreateSecret");
  if (listTool === undefined || getTool === undefined || createTool === undefined) {
    throw new Error("Benchmark tools missing");
  }
  client.buildUrl("/catalog/usql/databases", { "api-version": "2015-10-01-preview" });

  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await client.listDatabases({ top: index % 50, filter: "name eq 'master'" });
    await client.getTable("db1", "dbo", `table${index}`);
    const validated = listTool.inputSchema.safeParse({ top: 10 });
    if (!validated.success) {
      throw new Error("Benchmark schema rejected valid input");
    }
    await listTool.handler({ top: 10 });
    await getTool.handler({ databaseName: "db1", schemaName: "dbo", tableName: "t1" });
    await createTool.handler({ databaseName: "db1", secretName: "s1", body: { password: "pw" } });
  }
  return performance.now() - started;
}

const elapsedMs = await run();
const opsPerSec = Math.round((ITERATIONS * 1000) / elapsedMs);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
