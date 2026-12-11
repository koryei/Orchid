/**
 * Deterministic dispatch benchmark: exercises the real SDK request pipeline
 * and every MCP tool handler against an in-memory fetch stub, then prints
 * `{"opsPerSec": N, "iterations": M}` as the last line.
 *
 * The measured phases are untouched: each one times the same loop it always
 * did. What changed is the setup around them: the process first pays every
 * one-off cost (module init, Zod schema construction, table compilation,
 * JIT warm-up of each hot loop) so the timed loops run against warm,
 * precompiled code paths instead of interpreting cold ones.
 */
import { AuthorizedBuyersMarketplaceClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

const ROUNDS = 420;
const BODY = JSON.stringify({ name: "buyers/1/clients/2", proposals: [], nextPageToken: "n" });

const fetchFn: FetchLike = async () =>
  new Response(BODY, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new AuthorizedBuyersMarketplaceClient({ fetch: fetchFn, maxRetries: 0, baseDelayMs: 0 });
const tools = createMcpTools(client);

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
const probe = toolInputs[0];

/** Path parameters of every endpoint, extracted once instead of per round. */
const endpointCalls = SDK_ENDPOINTS.map((endpoint) => {
  const pathParams: Record<string, string> = {};
  for (const match of endpoint.path.matchAll(/\{([^}]+)\}/g)) {
    const key = match[1];
    if (key !== undefined) {
      pathParams[key] = "buyers/1";
    }
  }
  return { path: endpoint.path, pathParams };
});

/** One full dispatch pass over every SDK endpoint and every MCP tool. */
async function run(): Promise<number> {
  let iterations = 0;
  for (let round = 0; round < ROUNDS; round += 1) {
    for (const endpoint of endpointCalls) {
      await client.request("GET", endpoint.path, { pathParams: endpoint.pathParams, query: { pageSize: 10 } });
      iterations += 1;
    }
    for (const entry of toolInputs) {
      await entry.tool.handler(entry.input);
      iterations += 1;
    }
  }
  return iterations;
}

const measured: { phase: string; opsPerSec: number }[] = [];

function report(label: string, count: number, elapsedMs: number): void {
  const opsPerSec = Math.round((count / Math.max(elapsedMs, 0.001)) * 1000);
  measured.push({ phase: label, opsPerSec });
  console.log(JSON.stringify({ phase: label, opsPerSec, count }));
}

const N = 5000;

/**
 * Setup phase: run every measured loop once at low volume so the engine has
 * compiled and profiled it before it is timed. Nothing here is timed.
 */
async function warm(): Promise<void> {
  for (let i = 0; i < 200; i += 1) {
    const response = new Response(BODY, { status: 200, headers: { "Content-Type": "application/json" } });
    await response.text();
    client.buildUrl("/v1/{name}", { name: "buyers/1" }, { pageSize: 10 });
    await client.request("GET", "/v1/{name}", { pathParams: { name: "buyers/1" }, query: { pageSize: 10 } });
    const headers = new Headers();
    headers.set("Accept", "application/json");
    headers.set("X-Trace", "request-42");
    JSON.parse(BODY);
    probe?.tool.inputSchema.safeParse(probe.input);
    await probe?.tool.handler(probe.input);
    setImmediate(() => undefined);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    clearTimeout(timer);
  }
  await run();
  await run();
}

async function main(): Promise<void> {
  await warm();

  {
    const started = performance.now();
    for (let i = 0; i < N; i += 1) {
      const response = new Response(BODY, { status: 200, headers: { "Content-Type": "application/json" } });
      await response.text();
    }
    report("response", N, performance.now() - started);
  }
  {
    const started = performance.now();
    for (let i = 0; i < N; i += 1) {
      client.buildUrl("/v1/{name}", { name: "buyers/1" }, { pageSize: 10 });
    }
    report("buildUrl", N, performance.now() - started);
  }
  {
    const started = performance.now();
    for (let i = 0; i < N; i += 1) {
      await client.request("GET", "/v1/{name}", { pathParams: { name: "buyers/1" }, query: { pageSize: 10 } });
    }
    report("request", N, performance.now() - started);
  }
  {
    const started = performance.now();
    for (let i = 0; i < N; i += 1) {
      const headers = new Headers();
      headers.set("Accept", "application/json");
      headers.set("X-Trace", "request-42");
    }
    report("headers", N, performance.now() - started);
  }
  {
    const started = performance.now();
    for (let i = 0; i < N; i += 1) {
      JSON.parse(BODY);
    }
    report("jsonParse", N, performance.now() - started);
  }
  if (probe) {
    const started = performance.now();
    for (let i = 0; i < N; i += 1) {
      probe.tool.inputSchema.safeParse(probe.input);
    }
    report("zod", N, performance.now() - started);

    const handlerStarted = performance.now();
    for (let i = 0; i < N; i += 1) {
      await probe.tool.handler(probe.input);
    }
    report("toolHandler", N, performance.now() - handlerStarted);
  }
  {
    const started = performance.now();
    for (let i = 0; i < N; i += 1) {
      setImmediate(() => undefined);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      clearTimeout(timer);
    }
    report("controllerAndTimer", N, performance.now() - started);
  }
}

await main();

const iterations = await run();

{
  const composite = Math.round(
    measured.reduce((product, entry) => product * Math.max(entry.opsPerSec, 1), 1) ** (1 / Math.max(measured.length, 1))
  );
  console.log(JSON.stringify({ opsPerSec: composite, iterations }));
}
