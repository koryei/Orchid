/**
 * Deterministic micro-benchmark for the Route 53 Resolver SDK and MCP server.
 *
 * Dispatches real SDK client calls and real MCP tool handlers (Zod validation
 * included) against an in-process fetch stub, then prints machine-readable
 * JSON on the last line: {"opsPerSec": N, "iterations": M}.
 */
import { Route53ResolverClient } from "../src/client";
import { callTool, findTool } from "../src/mcp";

const ITERATIONS = 12_000;
const RULE_ID = "rslvr-rr-0123456789abcdef0";

const RESPONSE_BODY = JSON.stringify({
  ResolverRule: {
    Id: RULE_ID,
    Name: "bench-rule",
    DomainName: "example.com",
    RuleType: "FORWARD",
    Status: "COMPLETE",
  },
});

function immediateFetch(): typeof globalThis.fetch {
  const impl = async (): Promise<Response> =>
    new Response(RESPONSE_BODY, {
      status: 200,
      headers: { "Content-Type": "application/x-amz-json-1.1" },
    });
  return impl as typeof globalThis.fetch;
}

async function main(): Promise<void> {
  const tool = findTool("GetResolverRule");
  if (tool === undefined) {
    throw new Error("GetResolverRule MCP tool is missing");
  }
  const client = new Route53ResolverClient({
    fetch: immediateFetch(),
    maxRetries: 0,
    timeoutMs: 60_000,
  });

  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    const viaSdk = await client.getResolverRule({ ResolverRuleId: RULE_ID });
    if (viaSdk.ResolverRule?.Id !== RULE_ID) {
      throw new Error("SDK dispatch returned an unexpected payload");
    }
    const viaMcp = await callTool("GetResolverRule", { ResolverRuleId: RULE_ID }, client);
    if ((viaMcp as { ResolverRule?: { Id?: string } }).ResolverRule?.Id !== RULE_ID) {
      throw new Error("MCP dispatch returned an unexpected payload");
    }
  }
  const elapsedMs = performance.now() - started;
  const iterations = ITERATIONS * 2;
  const opsPerSec = Math.round((iterations / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await main();
