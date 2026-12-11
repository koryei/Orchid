/**
 * Deterministic micro-benchmark for the Cloud Identity SDK and MCP dispatch.
 *
 * Runs at least 10,000 real dispatches (URL building + request/response cycle
 * against an in-memory transport + MCP tool validation) and prints, as its
 * last line, `{"opsPerSec": N, "iterations": M}`.
 */
import { CloudIdentityClient, createMcpServer, type FetchLike } from "../src/index";

const ITERATIONS = 10_000;

const transport: FetchLike = async () =>
  new Response(JSON.stringify({ groups: [{ name: "groups/1" }], nextPageToken: "" }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new CloudIdentityClient({ fetch: transport, maxRetries: 0 });
const server = createMcpServer(client);

async function run(): Promise<void> {
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await client.groupsList({ parent: `customers/C${i % 97}`, pageSize: 10 });
    await client.membershipsLookup({ parent: "groups/1", "memberKey.id": `user${i % 89}@example.com` });
    await server.callTool("device_users_list", { parent: `devices/${i % 71}/deviceUsers` });
  }
  const elapsedMs = performance.now() - started;
  const iterations = ITERATIONS * 3;
  const opsPerSec = Math.round((iterations / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await run();
