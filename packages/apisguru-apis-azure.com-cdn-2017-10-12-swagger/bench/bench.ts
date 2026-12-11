/**
 * Deterministic micro-benchmark: real SDK request dispatch plus real MCP tool
 * dispatch (Zod validation included) against an in-memory fetch stub.
 *
 * Prints `{"opsPerSec": number, "iterations": number}` as its last line.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 20_000;
const PROFILE_GET = {
  subscriptionId: "sub",
  resourceGroupName: "RG",
  profileName: "profile1",
};

const payload = new TextEncoder().encode(
  JSON.stringify({ id: "/subscriptions/sub", name: "profile1", sku: { name: "Standard_Akamai" } })
);

const fetchStub: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: fetchStub, accessToken: "bench-token", maxRetries: 0 });
const server = createMcpServer(client);
const tool = server.tools.find((entry) => entry.name === "profiles_get");

if (!tool) {
  throw new Error("profiles_get tool missing");
}

// Warm up both paths so the measurement only covers steady-state dispatch.
for (let i = 0; i < 100; i += 1) {
  await client.profilesGet(PROFILE_GET);
  await tool.handler(PROFILE_GET);
}

let iterations = 0;
const started = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  await client.profilesGet(PROFILE_GET);
  iterations += 1;
  const result = await tool.handler(PROFILE_GET);
  if (result.isError !== undefined) {
    throw new Error("MCP dispatch failed during benchmark");
  }
  iterations += 1;
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((iterations / Math.max(elapsedMs, 0.001)) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations }));
