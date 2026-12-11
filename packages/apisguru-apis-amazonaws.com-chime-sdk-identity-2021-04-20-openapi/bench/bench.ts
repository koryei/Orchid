import { ChimeIdentityClient, createClient } from "../../src/client";
import { createMcpTools } from "../../src/mcp";

const ITERATIONS = 10_000;
const arn = "arn:aws:chime:us-east-1:123456789012:app-instance/abc";

const client = createClient({
  baseUrl: "https://bench.local",
  fetch: async () =>
    new Response(JSON.stringify({ AppInstance: { AppInstanceArn: arn } }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }),
});

const describeTool = createMcpTools(client).find((tool) => tool.name === "describe_app_instance");
if (!describeTool) {
  throw new Error("describe_app_instance tool missing");
}

const started = performance.now();
let dispatches = 0;

for (let i = 0; i < ITERATIONS; i += 1) {
  const url = client.buildUrl(`/app-instances/${encodeURIComponent(arn)}`, { "max-results": i % 50 });
  ChimeIdentityClient.buildPath("/app-instances/{appInstanceArn}", { appInstanceArn: arn });
  const result = await describeTool.handler({ appInstanceArn: `${arn}-${i % 7}` });
  if (result.isError) {
    throw new Error(`bench dispatch failed for ${url.pathname}`);
  }
  dispatches += 1;
}

const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((dispatches / Math.max(elapsedMs, 0.001)) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: dispatches }));
