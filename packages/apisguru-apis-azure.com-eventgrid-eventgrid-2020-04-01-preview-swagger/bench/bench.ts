/**
 * Deterministic micro-benchmark for the Event Grid SDK and MCP dispatch layer.
 *
 * Runs at least 10,000 real iterations of SDK request building plus MCP tool
 * dispatch against an in-memory mock transport, and prints the final metrics
 * as JSON: {"opsPerSec": number, "iterations": number}.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;

const SUB = "5b4b650e-28b9-4790-b3ab-ddbd88d727c4";
const RG = "examplerg";

const payload = JSON.stringify({ value: [{ name: "exampletopic2", location: "westus2" }] });

const fetchStub: FetchLike = async () => new Response(payload, { status: 200 });

const client = new OrchidClient({ fetch: fetchStub, maxRetries: 0 });
const server = createMcpServer(client);

async function run(): Promise<void> {
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    const url = client.buildUrl(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
      { subscriptionId: SUB, resourceGroupName: RG, topicName: `exampletopic${i % 7}` },
      { "api-version": client.apiVersion, $top: (i % 100) + 1 }
    );
    if (url.origin !== "https://management.azure.com") {
      throw new Error("unexpected origin");
    }
    await client.topicsGet(SUB, RG, `exampletopic${i % 7}`);
    const result = await server.callTool("topics_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      topicName: `exampletopic${i % 7}`,
    });
    if (result.isError) {
      throw new Error("MCP dispatch failed");
    }
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await run();
