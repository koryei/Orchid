import { AutopilotClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

/** Deterministic in-process fetch so the benchmark measures dispatch, not I/O. */
const stubFetch: FetchLike = async () =>
  new Response(JSON.stringify({ sid: "UA1", meta: { page: 0, page_size: 50 } }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const ITERATIONS = 10_000;
const BASE_URL = "https://autopilot.twilio.com";
const IDS = ["UA1", "UD2", "UE3", "UF4"];

function pathParams(path: string): Record<string, string> {
  const out: Record<string, string> = {};
  let index = 0;
  for (const match of path.matchAll(/\{([^{}]+)\}/g)) {
    out[match[1] ?? ""] = IDS[index % IDS.length] ?? "UA1";
    index += 1;
  }
  return out;
}

async function main(): Promise<void> {
  const client = new AutopilotClient({ fetch: stubFetch, baseUrl: BASE_URL, maxRetries: 0 });
  const server = createMcpServer(client);
  const tools = MCP_TOOLS;
  const started = performance.now();
  let iterations = 0;

  for (let i = 0; i < ITERATIONS; i += 1) {
    const endpoint = SDK_ENDPOINTS[i % SDK_ENDPOINTS.length];
    const tool = tools[i % tools.length];
    if (endpoint === undefined || tool === undefined) {
      break;
    }
    client.buildUrl(endpoint.path, { PageSize: 50 }, pathParams(endpoint.path));
    const parsed = tool.inputSchema.safeParse({});
    if (parsed.success) {
      await tool.handler(parsed.data);
    }
    await server.callTool("fetch_assistant", { Sid: "UA1" });
    iterations += 1;
  }

  const elapsedMs = Math.max(performance.now() - started, 1);
  const opsPerSec = Math.round((iterations / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await main();
