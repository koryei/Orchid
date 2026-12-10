/**
 * Deterministic micro-benchmark for the Domains RDAP SDK request pipeline.
 * Prints a single JSON line: {"opsPerSec": number, "iterations": number}
 */
import { DomainsRdapClient } from "../src/client";

const ITERATIONS = 20000;

const noopFetch = (async (): Promise<Response> =>
  new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "content-type": "application/json" },
  })) as unknown as typeof fetch;

const client = new DomainsRdapClient({ fetch: noopFetch });

async function runOnce(index: number): Promise<void> {
  const domain = `example-${index % 97}.com`;
  if (index % 5 === 0) {
    await client.domainGet({ domainName: domain, key: "bench-key", prettyPrint: false });
  } else if (index % 5 === 1) {
    await client.ipGet({ ipId: "10.0.0.1", ipId1: String(index % 32) });
  } else if (index % 5 === 2) {
    await client.getDomains({ quotaUser: `worker-${index % 60}` });
  } else if (index % 5 === 3) {
    await client.nameserverGet({ nameserverId: `ns${index % 13}.example.com`, xgafv: "1" });
  } else {
    await client.getHelp({ fields: "contentType,data" });
  }
}

const warmup = 500;
for (let i = 0; i < warmup; i++) await runOnce(i);

const started = performance.now();
for (let i = 0; i < ITERATIONS; i++) await runOnce(i);
const elapsedMs = performance.now() - started;

const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
