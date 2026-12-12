/**
 * Micro-benchmark for the CloudFront SDK/MCP dispatch path.
 *
 * Runs at least 10,000 iterations of real dispatch work (path filling, query
 * building, origin resolution, body serialization, MCP schema validation and
 * SDK method dispatch against a local stub transport) and prints a JSON line
 * with the measured throughput as its LAST line.
 */
import { CloudFrontClient, SDK_ENDPOINTS, appendQuery, fillPath, resolveSameOrigin } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const ITERATIONS = 12_000;

const stubFetch = (async (): Promise<Response> => new Response("<Ok/>", { status: 200 })) as unknown as typeof globalThis.fetch;

const client = new CloudFrontClient({ baseUrl: "https://cloudfront.amazonaws.com", fetch: stubFetch, maxRetries: 0 });
const tools = MCP_TOOLS;

async function runIteration(index: number): Promise<void> {
  const endpoint = SDK_ENDPOINTS[index % SDK_ENDPOINTS.length];
  if (endpoint === undefined) {
    throw new Error("no endpoint");
  }
  const filled = endpoint.path.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => `v-${key}`);
  const withQuery = appendQuery(filled, { Marker: `m${index}`, MaxItems: "10" });
  resolveSameOrigin("https://cloudfront.amazonaws.com", withQuery);
  fillPath("/2017-10-30/distribution/{Id}/config", { Id: `E${index}` });

  const tool = tools[index % tools.length];
  if (tool === undefined) {
    throw new Error("no tool");
  }
  tool.inputSchema.safeParse({ Id: `E${index}`, Marker: "m1" });

  if (index % 3 === 0) {
    await client.getDistribution(`E${index}`);
  } else if (index % 3 === 1) {
    await client.listDistributions({ Marker: `m${index}`, MaxItems: "5" });
  } else {
    await client.listTagsForResource("arn:aws:cloudfront::123456789012:distribution/E1");
  }
}

async function main(): Promise<void> {
  for (let warmup = 0; warmup < 500; warmup += 1) {
    await runIteration(warmup);
  }
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await runIteration(index);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
