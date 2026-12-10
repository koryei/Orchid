import { OrchidClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;

function staticFetch(body: string): FetchLike {
  return async () =>
    new Response(body, { status: 200, headers: { "Content-Type": "application/json" } });
}

const DATABASE_BODY = JSON.stringify({
  computeAccountName: "contosoadla",
  databaseName: "master",
  version: "34adfa4f-cedf-4dc0-ba29-b6d1a69ab345",
});

const TABLE_LIST_BODY = JSON.stringify({
  nextLink: "https://azure.local/catalog/usql/databases/master/schemas/dbo/tables?$skiptoken=t",
  value: [
    {
      databaseName: "master",
      schemaName: "dbo",
      tableName: "t1",
      columnList: [{ name: "c1", type: "System.String" }],
    },
  ],
});

async function measure(iterations: number, work: (index: number) => Promise<unknown>): Promise<number> {
  const started = performance.now();
  for (let index = 0; index < iterations; index += 1) {
    await work(index);
  }
  const elapsedMs = performance.now() - started;
  return Math.round((iterations / elapsedMs) * 1000);
}

const sdkClient = createClient({ fetch: staticFetch(DATABASE_BODY), accessToken: "bench-token" });
const mcp = createMcpServer(new OrchidClient({ fetch: staticFetch(TABLE_LIST_BODY) }));

const sdkOps = await measure(ITERATIONS, async () => sdkClient.catalogGetDatabase("master"));
const mcpOps = await measure(ITERATIONS, async () =>
  mcp.callTool("catalog_list_tables", { databaseName: "master", schemaName: "dbo" })
);

const opsPerSec = sdkOps + mcpOps;
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS * 2 }));
