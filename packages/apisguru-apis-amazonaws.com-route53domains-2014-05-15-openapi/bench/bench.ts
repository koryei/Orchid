/**
 * Deterministic micro-benchmark for the Route 53 Domains SDK and MCP dispatch.
 *
 * Runs at least 10000 real dispatches through the SDK client (with an
 * in-process fetch stub, so no socket is involved) and through the MCP tool
 * handlers, then prints the throughput as JSON on the last line.
 */
import { Route53DomainsClient } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const ITERATIONS = 12_000;

const OK_BODY = JSON.stringify({ OperationId: "op-bench", Domains: [], TagList: [] });

const stubFetch = async (): Promise<Response> =>
  new Response(OK_BODY, {
    status: 200,
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });

const client = new Route53DomainsClient({
  fetch: stubFetch as unknown as typeof globalThis.fetch,
  maxRetries: 0,
});

const deleteDomainTool = MCP_TOOLS.find((tool) => tool.name === "DeleteDomain");

if (deleteDomainTool === undefined) {
  throw new Error("benchmark requires the DeleteDomain MCP tool");
}

async function dispatchOnce(): Promise<void> {
  await client.deleteDomain({ DomainName: "bench.example" });
  await client.listDomains({ MaxItems: 1 });
  await deleteDomainTool.handler({ DomainName: "bench.example" }, client);
}

const started = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  await dispatchOnce();
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
