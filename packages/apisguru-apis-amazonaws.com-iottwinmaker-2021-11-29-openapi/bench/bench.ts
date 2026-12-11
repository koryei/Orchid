/**
 * Deterministic micro-benchmark for the TwinMaker SDK and MCP dispatch layer.
 *
 * Runs real in-process dispatch (path building, query encoding, JSON
 * serialisation, response parsing and MCP tool validation) against a
 * zero-latency in-memory transport and prints a single JSON line:
 * `{"opsPerSec": number, "iterations": number}`.
 */
import { TwinMakerClient } from "../src/client";
import { MCP_TOOLS, callTool } from "../src/mcp";

const ITERATIONS = 12_000;

const transport = (async (input: string | URL | Request): Promise<Response> => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  const path = new URL(url).pathname;
  const body = path.endsWith("/entities")
    ? { entityId: "e-1", arn: "arn:aws:iottwinmaker:us-east-1:1:entity/e-1", state: "ACTIVE" }
    : path.startsWith("/workspaces/")
      ? { workspaceId: "ws-1", arn: "arn:aws:iottwinmaker:us-east-1:1:workspace/ws-1" }
      : { sceneId: "s-1", contentLocation: "s3://bucket/scene.json" };
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}) as typeof globalThis.fetch;

const client = new TwinMakerClient({ fetch: transport, maxRetries: 0 });

const toolNames = MCP_TOOLS.map((tool) => tool.name);

async function dispatch(index: number): Promise<void> {
  switch (index % 4) {
    case 0:
      await client.createEntity("ws-1", { entityName: "Boiler", tags: { env: "prod" } });
      return;
    case 1:
      await client.listWorkspaces({}, { maxResults: "10", nextToken: "cursor" });
      return;
    case 2:
      await client.untagResource({ resourceARN: "arn:aws:iottwinmaker:r", tagKeys: ["a", "b"] });
      return;
    default: {
      const name = toolNames[index % toolNames.length] ?? "GetPricingPlan";
      if (name === "GetPricingPlan") {
        await callTool(name, {}, client);
      } else if (name === "GetWorkspace") {
        await callTool(name, { workspaceId: "ws-1" }, client);
      } else {
        await client.getScene("ws-1", "s-1");
      }
    }
  }
}

const started = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  await dispatch(i);
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
