/**
 * Deterministic micro-benchmark for the Global Accelerator SDK and MCP server.
 *
 * Runs real client dispatch (URL construction, query encoding, request/response
 * round-trip through a mock transport) and real MCP tool validation plus handler
 * dispatch, then prints `{"opsPerSec": number, "iterations": number}`.
 */
import { GlobalAcceleratorClient, type ListTagsForResourceRequest } from "../src/client";
import { MCP_TOOLS, findTool } from "../src/mcp";
import { appendQuery } from "../src/query";
import { resolveSameOrigin } from "../src/url";

const ITERATIONS = 12_000;
const BASE = "https://globalaccelerator.us-east-1.amazonaws.com";
const ACCELERATOR_ARN =
  "arn:aws:globalaccelerator::123456789012:accelerator/1234abcd-abcd-1234-abcd-1234abcdefgh";

const responseBody = JSON.stringify({ Tags: [{ Key: "env", Value: "bench" }] });

function mockFetch(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  const url =
    typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  if (!url.startsWith(BASE)) {
    throw new Error("benchmark transport received a foreign origin");
  }
  if (new Headers(init?.headers).get("X-Amz-Target") === null) {
    throw new Error("benchmark transport received a request without X-Amz-Target");
  }
  return Promise.resolve(new Response(responseBody, { status: 200 }));
}

const client = new GlobalAcceleratorClient({
  fetch: mockFetch as typeof globalThis.fetch,
  baseUrl: BASE,
});

const tagsTool = findTool("ListTagsForResource");
if (tagsTool === undefined) {
  throw new Error("ListTagsForResource tool missing from MCP_TOOLS");
}

const tagsPayload: ListTagsForResourceRequest = { ResourceArn: ACCELERATOR_ARN };
const toolCount = MCP_TOOLS.length;

async function dispatchOnce(index: number): Promise<void> {
  const path = appendQuery(
    client.operationPath("ListTagsForResource"),
    index % 2 === 0 ? { MaxResults: index % 100 } : {}
  );
  const url = resolveSameOrigin(BASE, path);
  if (!url.includes("X-Amz-Target=GlobalAccelerator_V20180706.ListTagsForResource")) {
    throw new Error("benchmark produced a malformed operation URL");
  }
  const parsed = tagsTool?.inputSchema.safeParse(tagsPayload);
  if (parsed === undefined || !parsed.success) {
    throw new Error("benchmark payload failed schema validation");
  }
  const res = await client.listTagsForResource(tagsPayload);
  if (res.Tags?.[0]?.Key !== "env" || toolCount === 0) {
    throw new Error("benchmark response was not decoded");
  }
}

/** Runs `iterations` real SDK/MCP dispatches and reports the measured throughput. */
export async function runBenchmark(
  iterations: number = ITERATIONS
): Promise<{ opsPerSec: number; iterations: number }> {
  const started = performance.now();
  for (let i = 0; i < iterations; i += 1) {
    await dispatchOnce(i);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((iterations / Math.max(elapsedMs, 0.001)) * 1000);
  return { opsPerSec, iterations };
}

if (import.meta.main) {
  const result = await runBenchmark();
  console.log(JSON.stringify(result));
}
