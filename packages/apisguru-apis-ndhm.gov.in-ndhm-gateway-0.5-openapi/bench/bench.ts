/**
 * Deterministic micro-benchmark for the NDHM Gateway SDK and MCP dispatch.
 *
 * Every iteration performs a real SDK request (URL building, header
 * sanitising, JSON body sanitising, response parsing) and a real MCP tool
 * dispatch (Zod validation plus handler execution) against an in-memory fetch,
 * so the reported ops/sec reflects genuine dispatch cost and not a no-op loop.
 */

import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;

const fetchImpl: FetchLike = async (input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  const method = init?.method ?? "GET";
  if (method === "GET" && url.endsWith("/heartbeat")) {
    return new Response(JSON.stringify({ status: "UP", timestamp: "2024-01-01T00:00:00.000Z" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }
  if (method === "GET") {
    return new Response(JSON.stringify({ keys: [{ kty: "RSA", kid: "k-1" }] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }
  return new Response(null, { status: 202 });
};

const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
const server = createMcpServer(client);

async function oneIteration(index: number): Promise<number> {
  let checksum = 0;
  const heartbeat = await client.getHeartbeat({ cmId: "sbx", authorization: "Bearer bench-token" });
  checksum += heartbeat.status === "UP" ? 1 : 0;

  const certs = await client.getCerts();
  checksum += certs.keys?.length ?? 0;

  await client.createSession({
    clientId: `cm-${index % 7}`,
    clientSecret: "bench-secret",
    grantType: "client_credentials",
  });

  const toolResult = await server.callTool("init_consent_request", {
    consent: { purpose: { code: "CAREMGT" }, patient: { id: `patient-${index % 13}` } },
    cmId: "sbx",
  });
  checksum += toolResult.isError === undefined ? 1 : 0;

  const profileResult = await server.callTool("get_service_profile", { serviceId: `svc-${index % 5}` });
  checksum += profileResult.isError === undefined ? 1 : 0;

  return checksum;
}

async function main(): Promise<void> {
  let checksum = 0;
  for (let warmup = 0; warmup < 200; warmup += 1) {
    checksum += await oneIteration(warmup);
  }

  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    checksum += await oneIteration(index);
  }
  const elapsedMs = performance.now() - started;
  if (checksum <= 0) {
    throw new Error("benchmark checksum collapsed");
  }

  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
