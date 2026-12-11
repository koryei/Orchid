/**
 * Deterministic micro-benchmark for the ClickSend SDK and MCP dispatch paths.
 *
 * Runs at least 10000 real dispatches (URL building, path expansion, header
 * assembly, JSON parsing, and Zod validation for MCP tools) against a local
 * in-process mock and prints `{"opsPerSec": N, "iterations": M}` as its last line.
 */
import { OrchidClient, SDK_ENDPOINTS, createMcpServer } from "../src/index";
import { jsonReply, startMock } from "../test/mock-server";

/** Throughput measurement of one dispatch loop. */
export interface DispatchStats {
  readonly opsPerSec: number;
  readonly iterations: number;
}

const MIN_ITERATIONS = 10_000;
const DEFAULT_ITERATIONS = 20_000;
const WARMUP = 500;

function pathParamsFor(path: string): Record<string, string> {
  const values: Record<string, string> = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = (match[1] ?? "").split("?")[0]?.split("&")[0] ?? "";
    if (name.length > 0) {
      values[name] = "1";
    }
  }
  return values;
}

/** Drive real SDK dispatch over every endpoint in round-robin order. */
export async function runSdkDispatch(iterations: number): Promise<DispatchStats> {
  const mock = startMock(() => jsonReply({ http_code: 200, response_code: "SUCCESS", data: [] }));
  try {
    const client = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 0, timeoutMs: 5_000 });
    const endpoints = SDK_ENDPOINTS;
    for (let index = 0; index < WARMUP; index += 1) {
      const endpoint = endpoints[index % endpoints.length];
      if (!endpoint) break;
      await client.call(endpoint.method, endpoint.path, {
        pathParams: pathParamsFor(endpoint.path),
        query: { page: 1 },
      });
    }
    const started = performance.now();
    for (let index = 0; index < iterations; index += 1) {
      const endpoint = endpoints[index % endpoints.length];
      if (!endpoint) break;
      await client.call(endpoint.method, endpoint.path, {
        pathParams: pathParamsFor(endpoint.path),
        query: { page: 1 },
      });
    }
    const elapsedMs = performance.now() - started;
    return { opsPerSec: Math.round((iterations * 1000) / Math.max(elapsedMs, 0.001)), iterations };
  } finally {
    mock.stop();
  }
}

/** Drive real MCP dispatch (Zod validation + handler + SDK transport). */
export async function runMcpDispatch(iterations: number): Promise<DispatchStats> {
  const mock = startMock(() => jsonReply({ http_code: 200, response_code: "SUCCESS", data: [] }));
  try {
    const server = createMcpServer(
      new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 0, timeoutMs: 5_000 })
    );
    const tools = server.tools;
    for (let index = 0; index < Math.min(WARMUP, iterations); index += 1) {
      const tool = tools[index % tools.length];
      if (!tool) break;
      await server.callTool(tool.name, { pathParams: pathParamsFor(tool.path), query: { page: 1 } });
    }
    const started = performance.now();
    for (let index = 0; index < iterations; index += 1) {
      const tool = tools[index % tools.length];
      if (!tool) break;
      await server.callTool(tool.name, { pathParams: pathParamsFor(tool.path), query: { page: 1 } });
    }
    const elapsedMs = performance.now() - started;
    return { opsPerSec: Math.round((iterations * 1000) / Math.max(elapsedMs, 0.001)), iterations };
  } finally {
    mock.stop();
  }
}

/** Run the benchmark and print the machine-readable metrics line. */
export async function main(argv: readonly string[] = process.argv.slice(2)): Promise<DispatchStats> {
  const requested = Number(argv[0] ?? DEFAULT_ITERATIONS);
  const iterations = Number.isFinite(requested)
    ? Math.max(Math.floor(requested), MIN_ITERATIONS)
    : DEFAULT_ITERATIONS;
  const sdk = await runSdkDispatch(iterations);
  const mcp = await runMcpDispatch(iterations);
  console.error(`sdk: ${sdk.opsPerSec} ops/sec over ${sdk.iterations} dispatches`);
  console.error(`mcp: ${mcp.opsPerSec} ops/sec over ${mcp.iterations} dispatches`);
  console.log(JSON.stringify({ opsPerSec: sdk.opsPerSec, iterations: sdk.iterations }));
  return sdk;
}

if (import.meta.main) {
  await main();
}
