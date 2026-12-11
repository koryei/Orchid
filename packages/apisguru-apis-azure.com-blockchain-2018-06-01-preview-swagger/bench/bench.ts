/**
 * Deterministic micro-benchmark for the Azure Blockchain SDK and MCP server.
 *
 * Every iteration performs a real end-to-end dispatch: the SDK builds and
 * validates the URL, the transport runs, the JSON body is parsed, and (on
 * odd iterations) the matching MCP tool schema validates the input and
 * invokes the handler. The transport is an in-process stub so the numbers
 * measure Orchid's own code rather than the network.
 *
 * The last line printed is always JSON: {"opsPerSec": number, "iterations": number}
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUB = "51766542-3ed7-4a72-a187-0c8ab644ddab";
const RG = "mygroup";
const MEMBER = "contosemember1";

const ITERATIONS = 12_000;
const WARMUP = 500;

const PAYLOAD = JSON.stringify({ value: [{ name: MEMBER, type: "Microsoft.Blockchain/blockchainMembers" }] });

/** Transport stub: a fresh Response per call, since bodies are single-use. */
const stubFetch: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: stubFetch, accessToken: "bench-token", maxRetries: 0 });
const server = createMcpServer(client);

const MCP_INPUT = {
  subscriptionId: SUB,
  resourceGroupName: RG,
  blockchainMemberName: MEMBER,
};

/** One dispatched round trip, alternating between the SDK and the MCP server. */
async function dispatch(index: number): Promise<void> {
  if (index % 2 === 0) {
    const member = await client.blockchainMembersGet(SUB, RG, MEMBER);
    if (member.name !== MEMBER) {
      throw new Error("SDK dispatch returned an unexpected payload");
    }
    return;
  }
  const result = await server.callTool("blockchain_members_get", MCP_INPUT);
  if (result.isError !== undefined) {
    throw new Error(`MCP dispatch failed: ${result.content[0]?.text ?? "unknown"}`);
  }
}

for (let i = 0; i < WARMUP; i += 1) {
  await dispatch(i);
}

const started = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  await dispatch(i);
}
const elapsedMs = performance.now() - started;

const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(`bench: ${ITERATIONS} dispatches in ${elapsedMs.toFixed(1)}ms`);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
