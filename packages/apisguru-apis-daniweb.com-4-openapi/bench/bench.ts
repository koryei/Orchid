/**
 * Deterministic micro-benchmark of SDK request dispatch and MCP tool dispatch.
 *
 * Runs at least 10000 iterations against an in-memory fetch double and prints
 * the measured throughput as JSON on the last line.
 */
import { DaniWebClient, ENDPOINTS, MCP_TOOLS, callTool } from "../src/index";
import type { EndpointSpec } from "../src/index";

type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

const ITERATIONS = 12_000;

const okBody = JSON.stringify({ data: [{ id: 1 }], success: true });

/** A zero-latency fetch double: no timers, no sockets, no randomness. */
const instantFetch: FetchLike = async () => new Response(okBody, { status: 200 });

const fetchDouble = instantFetch as unknown as typeof globalThis.fetch;

const endpoints: readonly EndpointSpec[] = Object.values(ENDPOINTS);
const idEndpoint: EndpointSpec = { method: "GET", path: "/users/{ID}", operationId: "getUsersById" };
const toolNames: readonly string[] = MCP_TOOLS.map((tool) => tool.name).filter((name) => name.length > 0);

function pick<T>(items: readonly T[], index: number): T {
  const value = items[index % items.length];
  if (value === undefined) throw new Error("empty benchmark corpus");
  return value;
}

async function run(): Promise<void> {
  const client = new DaniWebClient({ fetch: fetchDouble, token: "bench-token" });
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    if (i % 2 === 0) {
      const endpoint = pick(endpoints, i);
      await client.request(endpoint, { query: { offset: i } });
    } else {
      await client.request(idEndpoint, { pathParams: { ID: i + 1 } });
    }
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

async function runTools(): Promise<void> {
  const client = new DaniWebClient({ fetch: fetchDouble });
  const sample = toolNames.slice(0, 40);
  for (let i = 0; i < 400; i += 1) {
    const name = pick(sample, i);
    const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
    if (!tool) continue;
    const args: Record<string, unknown> = {};
    if (tool.path.includes("{ID}")) args.ID = 1;
    if (tool.inputSchema.safeParse(args).success) {
      await callTool(client, name, args);
    }
  }
}

await run();
await runTools();
