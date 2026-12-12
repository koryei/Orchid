/**
 * Micro-benchmark for the Key Vault SDK and MCP dispatch path.
 *
 * Every iteration performs a real SDK call (URL building, header assembly,
 * response decoding) and, on every tenth iteration, a real MCP tool handler
 * call. The fetch implementation is a local, allocation-only stub so the
 * measurement reflects Orchid's own code rather than socket latency.
 *
 * Run with `bun bench/bench.ts`. The last line is the machine-readable result:
 * {"opsPerSec": N, "iterations": M}
 */
import { KeyVaultClient, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

const MIN_ITERATIONS = 10_000;
const ITERATIONS = Math.max(MIN_ITERATIONS, Number(process.env["BENCH_ITERATIONS"] ?? MIN_ITERATIONS));
const WARMUP = 500;
const VAULT = "https://myvault.vault.azure.net";

const payload = JSON.stringify({ value: [{ id: "bench-secret", attributes: { enabled: true } }] });

const stubFetch: FetchLike = async (): Promise<Response> =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new KeyVaultClient({ fetch: stubFetch, baseUrl: VAULT, token: "bench-token" });
const tools = createMcpTools(client);
const secretTool = tools.find((tool) => tool.operationId === "GetSecret");
const cryptoTool = tools.find((tool) => tool.operationId === "encrypt");
if (!secretTool || !cryptoTool) {
  throw new Error("Benchmark tools missing from the MCP catalogue");
}
const callSecret = secretTool.handler;
const callEncrypt = cryptoTool.handler;

const getSecretInput = { secretName: "bench-secret", secretVersion: "v1" };
const encryptInput = { keyName: "bench-key", keyVersion: "v1", body: { alg: "RSA-OAEP", value: "cGF5bG9hZA" } };

/** One mixed SDK + MCP dispatch round; returns how many operations it performed. */
async function dispatch(index: number): Promise<number> {
  let operations = 0;
  await client.getSecret("bench-secret", `v${index % 8}`);
  operations += 1;
  if (index % 10 === 0) {
    await callSecret(getSecretInput);
    operations += 1;
  }
  if (index % 100 === 0) {
    await callEncrypt(encryptInput);
    operations += 1;
  }
  return operations;
}

async function run(): Promise<void> {
  // Warm up the JIT and the template cache before measuring.
  for (let warm = 0; warm < WARMUP; warm += 1) {
    await dispatch(warm);
  }

  let operations = 0;
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    operations += await dispatch(index);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((operations / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await run();
