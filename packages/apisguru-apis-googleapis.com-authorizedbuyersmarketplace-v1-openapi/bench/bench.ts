/**
 * Deterministic dispatch benchmark: exercises the real SDK request pipeline
 * and every MCP tool handler against an in-memory fetch stub, then prints
 * `{"opsPerSec": N, "iterations": M}` as the last line.
 */
import { AuthorizedBuyersMarketplaceClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

const ROUNDS = 420;
const BODY = JSON.stringify({ name: "buyers/1/clients/2", proposals: [], nextPageToken: "n" });

const fetchFn: FetchLike = async () =>
  new Response(BODY, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new AuthorizedBuyersMarketplaceClient({ fetch: fetchFn, maxRetries: 0, baseDelayMs: 0 });
const tools = createMcpTools(client);

/** Build a valid tool input from the path parameters of the tool's path. */
function inputFor(path: string): Record<string, string> {
  const input: Record<string, string> = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const key = match[1];
    if (key !== undefined) {
      input[key] = "buyers/1";
    }
  }
  return input;
}

const toolInputs = tools.map((tool) => ({ tool, input: inputFor(tool.path) }));

async function run(): Promise<number> {
  let iterations = 0;
  for (let round = 0; round < ROUNDS; round += 1) {
    for (const endpoint of SDK_ENDPOINTS) {
      const pathParams: Record<string, string> = {};
      for (const match of endpoint.path.matchAll(/\{([^}]+)\}/g)) {
        const key = match[1];
        if (key !== undefined) {
          pathParams[key] = "buyers/1";
        }
      }
      await client.request("GET", endpoint.path, { pathParams, query: { pageSize: 10 } });
      iterations += 1;
    }
    for (const entry of toolInputs) {
      await entry.tool.handler(entry.input);
      iterations += 1;
    }
  }
  return iterations;
}

const started = performance.now();
const iterations = await run();
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((iterations / Math.max(elapsedMs, 0.001)) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations }));
