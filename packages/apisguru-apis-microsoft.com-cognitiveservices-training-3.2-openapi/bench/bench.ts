import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const ITERATIONS = 20000;
const PROJECT_ID = "bc3f7dad-5544-468c-8573-3ef04d55463e";

const fetchImpl: FetchLike = async () => new Response("[]", { status: 200 });

const client = new OrchidClient({ fetch: fetchImpl, apiKey: "bench-key" });
const server = createMcpServer(client);

async function run(): Promise<void> {
  const tagTool = MCP_TOOLS.find((entry) => entry.name === "get_tags");
  if (!tagTool) {
    throw new Error("get_tags tool missing from MCP catalogue");
  }
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    const endpoint = SDK_ENDPOINTS[index % SDK_ENDPOINTS.length];
    if (!endpoint) {
      throw new Error("SDK endpoint manifest is empty");
    }
    client.buildUrl(endpoint.path.replace(/\{[^}]+\}/g, PROJECT_ID), { take: index % 50 });
    tagTool.inputSchema.safeParse({ projectId: PROJECT_ID });
    if (index % 100 === 0) {
      await server.callTool("get_tags", { projectId: PROJECT_ID });
    }
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await run();
