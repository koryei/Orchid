/**
 * Deterministic micro-benchmark for the Azure Migrate Hub SDK and MCP server.
 *
 * Runs real SDK dispatches (URL building, header assembly, JSON parsing,
 * retry-free happy path) plus real MCP tool dispatches (Zod validation and
 * handler execution) against an in-memory fetch, then prints
 * `{"opsPerSec": number, "iterations": number}` on the last line.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;
const WARMUP = 500;

const SUB = "75dd7e42-4fd1-4512-af04-83ad9864335b";
const RG = "myResourceGroup";
const PROJECT = "project01";
const SOLUTION = "dbsolution";

const PROJECT_PARAMS = {
  subscriptionId: SUB,
  resourceGroupName: RG,
  migrateProjectName: PROJECT,
} as const;

const SOLUTION_PARAMS = { ...PROJECT_PARAMS, solutionName: SOLUTION } as const;

const PROJECT_BODY = JSON.stringify({
  name: PROJECT,
  properties: { provisioningState: "Succeeded", registeredTools: ["ServerMigration"] },
  type: "Microsoft.Migrate/MigrateProjects",
});

const SOLUTION_BODY = JSON.stringify({
  name: SOLUTION,
  properties: { goal: "Databases", status: "Active" },
  type: "Microsoft.Migrate/MigrateProjects/Solutions",
});

const memoryFetch: FetchLike = (input) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  const path = url.pathname;
  if (path.endsWith("/solutions")) {
    return Promise.resolve(new Response(SOLUTION_BODY, { status: 200 }));
  }
  if (path.includes("/solutions/")) {
    return Promise.resolve(new Response(SOLUTION_BODY, { status: 200 }));
  }
  return Promise.resolve(new Response(PROJECT_BODY, { status: 200 }));
};

const client = new OrchidClient({ fetch: memoryFetch, accessToken: "bench-token" });
const server = createMcpServer(client);

const sdkDispatch = async (): Promise<void> => {
  await client.migrateProjectsGet(PROJECT_PARAMS);
  await client.solutionsEnumerate(PROJECT_PARAMS);
  await client.solutionsGet(SOLUTION_PARAMS);
};

const mcpDispatch = async (): Promise<void> => {
  await server.callTool("migrate_projects_get", PROJECT_PARAMS);
  await server.callTool("solutions_get", SOLUTION_PARAMS);
};

const one = async (): Promise<void> => {
  await sdkDispatch();
  await mcpDispatch();
};

const runBlock = async (count: number): Promise<void> => {
  for (let index = 0; index < count; index += 1) {
    await one();
  }
};

await runBlock(WARMUP);

const startedAt = performance.now();
await runBlock(ITERATIONS);
const elapsedMs = performance.now() - startedAt;

const opsPerSec = elapsedMs > 0 ? Math.round((ITERATIONS / elapsedMs) * 1000) : ITERATIONS;

console.log(
  JSON.stringify({
    opsPerSec,
    iterations: ITERATIONS,
    dispatchesPerIteration: 5,
    elapsedMs: Math.round(elapsedMs * 100) / 100,
  })
);
