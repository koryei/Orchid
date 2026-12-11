/**
 * Deterministic micro-benchmark for SDK and MCP dispatch.
 *
 * Runs at least 10000 dispatches against an in-process mock transport and
 * prints, as its last line, `{"opsPerSec": N, "iterations": M}`.
 */
import { LookoutEquipmentClient, type JsonObject } from "../src/client";
import { callTool } from "../src/mcp";

const ITERATIONS = 10_000;
const WARMUP = 200;

const DATASET = { DatasetName: "plant-pumps", DatasetArn: "arn:dataset", Status: "ACTIVE" };
const MODEL_LIST = { ModelSummaries: [{ ModelName: "pump-model" }], NextToken: "t2" };

const fetchImpl = (async (
  input: string | URL | Request,
  init?: RequestInit
): Promise<Response> => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  const target = new Headers(init?.headers).get("X-Amz-Target") ?? "";
  const body = target.endsWith(".ListModels") ? MODEL_LIST : DATASET;
  if (url.length === 0 || init?.method !== "POST") {
    throw new Error("unexpected dispatch shape");
  }
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}) as typeof globalThis.fetch;

const client = new LookoutEquipmentClient({ fetch: fetchImpl });

async function dispatch(index: number): Promise<void> {
  if (index % 2 === 0) {
    const res = await client.describeDataset({ DatasetName: "plant-pumps" });
    if (res.Status !== "ACTIVE") {
      throw new Error("SDK dispatch returned an unexpected payload");
    }
    return;
  }
  const input: JsonObject = { MaxResults: 10 };
  const res = (await callTool("ListModels", input, client)) as { NextToken?: string };
  if (res.NextToken !== "t2") {
    throw new Error("MCP dispatch returned an unexpected payload");
  }
}

async function run(count: number): Promise<void> {
  for (let i = 0; i < count; i += 1) {
    await dispatch(i);
  }
}

await run(WARMUP);

const started = performance.now();
await run(ITERATIONS);
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS * 1000) / Math.max(elapsedMs, 0.001));

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
