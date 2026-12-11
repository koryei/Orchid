/**
 * Deterministic micro-benchmark for the Macie 2 SDK and MCP dispatch layers.
 *
 * Runs real dispatches over a fixed workload against an in-memory fetch stub
 * (no socket involved) for both the SDK client and the MCP tool handlers, then
 * prints one JSON line: `{"opsPerSec": N, "iterations": M}`.
 */
import { MacieClient, type DispatchOptions, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

/** Minimum number of dispatch iterations the benchmark performs. */
const MIN_ITERATIONS = 10_000;

const SDK_WORKLOAD: readonly { readonly operationId: string; readonly options: DispatchOptions }[] = [
  { operationId: "GetMacieSession", options: {} },
  { operationId: "GetAllowList", options: { pathParams: { id: "abc123" } } },
  { operationId: "ListMembers", options: { query: { maxResults: 10, nextToken: "cursor" } } },
  {
    operationId: "TagResource",
    options: { pathParams: { resourceArn: "arn:aws:s3:::bucket" }, body: { tags: { a: "1" } } },
  },
  { operationId: "GetUsageTotals", options: { query: { timeRange: "MONTH_TO_DATE" } } },
  {
    operationId: "UntagResource",
    options: { pathParams: { resourceArn: "arn:aws:s3:::bucket" }, query: { tagKeys: ["x", "y"] } },
  },
];

const MCP_WORKLOAD: readonly { readonly name: string; readonly input: unknown }[] = [
  { name: "get_macie_session", input: {} },
  { name: "get_allow_list", input: { id: "abc123" } },
  { name: "list_members", input: { maxResults: 10, nextToken: "cursor" } },
  { name: "tag_resource", input: { resourceArn: "arn:aws:s3:::bucket", body: { tags: { a: "1" } } } },
];

const fetchStub: FetchLike = async () =>
  new Response('{"ok":true}', {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

async function runSdk(client: MacieClient, rounds: number): Promise<number> {
  let count = 0;
  for (let round = 0; round < rounds; round += 1) {
    for (const entry of SDK_WORKLOAD) {
      await client.request(entry.operationId, entry.options);
      count += 1;
    }
  }
  return count;
}

async function runMcp(server: ReturnType<typeof createMcpServer>, rounds: number): Promise<number> {
  let count = 0;
  for (let round = 0; round < rounds; round += 1) {
    for (const entry of MCP_WORKLOAD) {
      const result = await server.callTool(entry.name, entry.input);
      if (result.isError) {
        throw new Error(`MCP dispatch failed for ${entry.name}`);
      }
      count += 1;
    }
  }
  return count;
}

async function main(): Promise<void> {
  const client = new MacieClient({ fetch: fetchStub, maxRetries: 0, timeoutMs: 60_000 });
  const mcp = createMcpServer(client);
  const perRound = SDK_WORKLOAD.length + MCP_WORKLOAD.length;
  const rounds = Math.ceil(MIN_ITERATIONS / perRound);

  await runSdk(client, 1);
  await runMcp(mcp, 1);

  const started = performance.now();
  const iterations = (await runSdk(client, rounds)) + (await runMcp(mcp, rounds));
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((iterations / Math.max(elapsedMs, 0.001)) * 1000);

  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await main();
