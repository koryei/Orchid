/**
 * Deterministic SDK/MCP dispatch micro-benchmark.
 *
 * Every iteration performs a real `DriveClient.request` round trip through the
 * in-process fetch stub (URL building, query mapping, hardening checks, retry
 * budget, JSON parsing) plus a real MCP tool schema validation and handler
 * dispatch. The last printed line is the machine-readable metrics object.
 */
import { DriveClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_TOOLS, type McpTool } from "../src/mcp";

const ITERATIONS = 12_000;

const fetchStub: FetchLike = async () =>
  new Response(JSON.stringify({ kind: "drive#about", user: { displayName: "bench" } }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new DriveClient({ fetch: fetchStub, accessToken: "bench-token", maxRetries: 0 });

function requireTool(operationId: string): McpTool {
  const found = MCP_TOOLS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`${operationId} tool missing`);
  }
  return found;
}

const aboutTool = requireTool("drive.about.get");
const endpointCount = SDK_ENDPOINTS.length;

async function run(): Promise<void> {
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    const endpoint = SDK_ENDPOINTS[i % endpointCount];
    if (!endpoint) {
      throw new Error("empty endpoint table");
    }
    const pathParams: Record<string, string> = {};
    for (const match of endpoint.path.matchAll(/\{([^}]+)\}/g)) {
      pathParams[match[1] as string] = `id-${i}`;
    }
    await client.request(endpoint.method, endpoint.path, {
      pathParams,
      query: { fields: "id,name", prettyPrint: false },
    });
    const parsed = aboutTool.inputSchema.safeParse({ fields: "id", prettyPrint: true });
    if (!parsed.success) {
      throw new Error("bench schema validation failed");
    }
    await aboutTool.handler({ fields: "id" });
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS * 1000) / Math.max(elapsedMs, 0.001));
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await run();
