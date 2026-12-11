/**
 * Deterministic micro-benchmark for the Cost Management SDK and MCP dispatch.
 *
 * Runs at least 10,000 real dispatches (URL building + header sanitising +
 * JSON body sanitising for the SDK, Zod validation + handler wiring for MCP)
 * against an in-memory fetch so the number is stable on any host. The last
 * printed line is the JSON metrics object consumed by the milestone gate.
 */
import { OrchidClient, SDK_ENDPOINTS, type FetchLike, type ReportConfigDefinition } from "../src/client";
import { createMcpTools, type McpTool } from "../src/mcp";

const ITERATIONS = 10_000;

const REPORT_BODY: ReportConfigDefinition = {
  type: "Usage",
  timeframe: "MonthToDate",
  dataset: {
    granularity: "Daily",
    aggregation: { totalCost: { name: "PreTaxCost", function: "Sum" } },
    grouping: [{ type: "Dimension", name: "ResourceGroup" }],
  },
};

const PAYLOAD = {
  value: [
    {
      name: "dimensions_ResourceGroup",
      properties: { category: "ResourceGroup", total: 377, filterEnabled: true },
    },
  ],
};

const fetchImpl: FetchLike = async () =>
  new Response(JSON.stringify(PAYLOAD), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new OrchidClient({ fetch: fetchImpl, accessToken: "bench-token", maxRetries: 0 });
const tools: readonly McpTool[] = createMcpTools(client);
const toolByName = (name: string): McpTool => {
  const tool = tools.find((entry) => entry.name === name);
  if (tool === undefined) {
    throw new Error(`missing bench tool: ${name}`);
  }
  return tool;
};

const dimensionTool = toolByName("dimensions_list_by_subscription");
const queryTool = toolByName("query_usage_by_subscription");

const dimensionInput = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  top: 5,
  filter: "properties/category eq 'resourceId'",
};
const queryInput = { subscriptionId: "00000000-0000-0000-0000-000000000000", body: REPORT_BODY };

/** Dispatch one SDK call, cycling through every endpoint's URL construction. */
async function sdkDispatch(index: number): Promise<void> {
  const endpoint = SDK_ENDPOINTS[index % SDK_ENDPOINTS.length];
  if (endpoint === undefined) {
    return;
  }
  const path = endpoint.path.replace(/\{[^}]+\}/g, (match) =>
    encodeURIComponent(match.slice(1, -1).replace("Id", "-1").replace("Name", "-1"))
  );
  const url = client.buildUrl(path, { "api-version": "2018-12-01-preview" });
  if (!url.pathname.startsWith("/")) {
    throw new Error("invalid url");
  }
  if (endpoint.method === "POST") {
    await client.queryUsageBySubscription({ subscriptionId: "sub-bench", body: REPORT_BODY });
  } else {
    await client.dimensionsListBySubscription({ subscriptionId: "sub-bench", top: 5 });
  }
}

/** Dispatch one MCP tool call through schema validation and the handler. */
async function mcpDispatch(index: number): Promise<void> {
  if (index % 2 === 0) {
    const parsed = dimensionTool.inputSchema.safeParse(dimensionInput);
    if (!parsed.success) {
      throw new Error("bench input rejected");
    }
    await dimensionTool.handler(dimensionInput);
    return;
  }
  const parsed = queryTool.inputSchema.safeParse(queryInput);
  if (!parsed.success) {
    throw new Error("bench input rejected");
  }
  await queryTool.handler(queryInput);
}

async function run(): Promise<void> {
  // Warm up so JIT compilation is not counted in the measurement.
  for (let index = 0; index < 500; index += 1) {
    await sdkDispatch(index);
    await mcpDispatch(index);
  }
  let iterations = 0;
  const started = Bun.nanoseconds();
  for (let index = 0; index < ITERATIONS / 2; index += 1) {
    await sdkDispatch(index);
    await mcpDispatch(index);
    iterations += 2;
  }
  const elapsedNs = Bun.nanoseconds() - started;
  const opsPerSec = Math.round((iterations / elapsedNs) * 1e9);
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await run();
