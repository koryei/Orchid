/**
 * Deterministic micro-benchmark: dispatches real SDK operations and MCP tool
 * handlers against an in-memory fetch, then prints the throughput as JSON.
 */
import { KeyVaultClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;
const BODY = JSON.stringify({ value: [{ id: "bench-key" }], nextLink: "next" });

const fetchImpl: FetchLike = () => Promise.resolve(new Response(BODY, { status: 200, headers: { "Content-Type": "application/json" } }));

const client = new KeyVaultClient({ baseUrl: "https://vault.bench", token: "bench-token", fetch: fetchImpl });
const mcp = createMcpServer(client);

const SDK_CALLS: readonly ((index: number) => Promise<unknown>)[] = [
  () => client.getKeys(),
  (index) => client.getKey("bench-key", `v${index}`),
  (index) => client.setSecret("bench-secret", { value: `v${index}` }),
  () => client.getSecrets({ maxresults: 5 }),
  (index) => client.encrypt("bench-key", `v${index}`, { alg: "RSA-OAEP", value: "plain" }),
];

const MCP_CALLS: readonly ((index: number) => Promise<unknown>)[] = [
  () => mcp.callTool("get_keys", {}),
  (index) => mcp.callTool("get_secret", { "secret-name": "bench-secret", "secret-version": `v${index}` }),
  (index) => mcp.callTool("encrypt", { "key-name": "bench-key", "key-version": `v${index}`, body: { alg: "RSA-OAEP", value: "plain" } }),
];

async function runPass(): Promise<number> {
  const calls = [...SDK_CALLS, ...MCP_CALLS];
  for (let index = 0; index < ITERATIONS; index += 1) {
    const call = calls[index % calls.length];
    if (!call) {
      throw new Error("benchmark dispatch table is empty");
    }
    const result = await call(index);
    if (result === undefined || result === null) {
      throw new Error("benchmark dispatch returned no result");
    }
  }
  return ITERATIONS;
}

const started = performance.now();
const iterations = await runPass();
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((iterations / Math.max(elapsedMs, 0.001)) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations }));
