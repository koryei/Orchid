import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";

const SDK_ITERATIONS = 6_000;
const MCP_ITERATIONS = 6_000;

const ARGS: Record<string, string> = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  namespaceName: "ns",
  eventHubName: "eh",
  authorizationRuleName: "rule",
  consumerGroupName: "cg",
};

const PAYLOAD = JSON.stringify({ value: [{ name: "ns" }] });

const fetchImpl: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

function fill(path: string): Record<string, unknown> {
  const input: Record<string, unknown> = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      input[name] = ARGS[name] ?? "value";
    }
  }
  return input;
}

function resolve(path: string): string {
  return path.replace(/\{([^}]+)\}/g, (_match, name: string) => ARGS[name] ?? "value");
}

async function main(): Promise<void> {
  const client = new OrchidClient({ fetch: fetchImpl });
  const tools = createMcpTools(client);

  const sdkStart = performance.now();
  for (let index = 0; index < SDK_ITERATIONS; index += 1) {
    const endpoint = SDK_ENDPOINTS[index % SDK_ENDPOINTS.length];
    if (endpoint === undefined) {
      throw new Error("empty SDK endpoint table");
    }
    const url = client.buildUrl(resolve(endpoint.path), { "api-version": "2015-08-01" });
    if (url.origin !== "https://management.azure.com") {
      throw new Error("unexpected origin");
    }
  }
  const sdkMs = performance.now() - sdkStart;

  const mcpStart = performance.now();
  for (let index = 0; index < MCP_ITERATIONS; index += 1) {
    const tool = MCP_TOOLS[index % MCP_TOOLS.length];
    const local = tools[index % tools.length];
    if (tool === undefined || local === undefined) {
      throw new Error("empty MCP tool table");
    }
    const parsed = tool.inputSchema.safeParse(fill(tool.path));
    if (!parsed.success) {
      throw new Error(`schema rejected valid input for ${tool.name}`);
    }
    const result = await local.handler(fill(local.path));
    if (result.isError === true) {
      throw new Error(`handler failed for ${local.name}`);
    }
  }
  const mcpMs = performance.now() - mcpStart;

  const totalMs = sdkMs + mcpMs;
  const iterations = SDK_ITERATIONS + MCP_ITERATIONS;
  const opsPerSec = Math.round((iterations / Math.max(totalMs, 0.001)) * 1000);
  console.log(`sdk-dispatch: ${Math.round((SDK_ITERATIONS / Math.max(sdkMs, 0.001)) * 1000)} ops/sec`);
  console.log(`mcp-dispatch: ${Math.round((MCP_ITERATIONS / Math.max(mcpMs, 0.001)) * 1000)} ops/sec`);
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await main();
