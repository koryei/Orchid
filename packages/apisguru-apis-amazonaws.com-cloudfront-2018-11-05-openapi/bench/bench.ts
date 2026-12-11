/**
 * Deterministic micro-benchmark for the CloudFront SDK and MCP dispatch path.
 *
 * Every iteration performs one real dispatch through the SDK or the MCP
 * server against an in-process fetch stub, so the measured ops/sec reflects
 * path filling, query building, XML serialization, header handling, Zod
 * validation and response reading. The last printed line is machine readable:
 * {"opsPerSec": number, "iterations": number}
 */
import { CloudFrontClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, type McpTool } from "../src/mcp";

const ITERATIONS = 12_000;

const stubFetch = (async () =>
  new Response("<Distribution><Id>EDFDVBD632BHDS5</Id></Distribution>", {
    status: 200,
    headers: { "Content-Type": "text/xml" },
  })) as unknown as typeof globalThis.fetch;

const PATH_PARAMS: Record<string, string> = {
  Id: "EDFDVBD632BHDS5",
  DistributionId: "EDFDVBD632BHDS5",
  WebACLId: "web-acl-1",
};

const ARN = "arn:aws:cloudfront::123456789012:distribution/EDFDVBD632BHDS5";
const BODY = { Tags: { Items: [{ Key: "env", Value: "bench" }] } };

const CANDIDATE_INPUTS: readonly unknown[] = [
  { Id: "EDFDVBD632BHDS5" },
  { Marker: "m-1", MaxItems: "10" },
  { DistributionId: "EDFDVBD632BHDS5", Id: "I2J0I21PCUYOIK" },
  { WebACLId: "web-acl-1", MaxItems: "5" },
  { Resource: ARN },
  { Resource: ARN, Tags: { Items: [{ Key: "env", Value: "bench" }] } },
  { Resource: ARN, TagKeys: { Items: ["env"] } },
  { Id: "EDFDVBD632BHDS5", body: BODY },
  { Id: "EDFDVBD632BHDS5", "If-Match": "etag-1" },
  { DistributionId: "EDFDVBD632BHDS5", body: BODY },
  { body: BODY },
];

function paramsFor(template: string): Record<string, string> {
  const params: Record<string, string> = {};
  for (const match of template.matchAll(/\{([A-Za-z0-9_]+)\}/g)) {
    const key = match[1];
    if (key !== undefined) {
      params[key] = PATH_PARAMS[key] ?? "sample-id";
    }
  }
  return params;
}

function validInputFor(tool: McpTool): unknown {
  for (const candidate of CANDIDATE_INPUTS) {
    if (tool.inputSchema.safeParse(candidate).success) {
      return candidate;
    }
  }
  throw new Error(`no benchmark input satisfies the schema of ${tool.name}`);
}

async function main(): Promise<void> {
  const client = new CloudFrontClient({ fetch: stubFetch, maxRetries: 0 });
  const toolInputs = new Map<string, unknown>();
  for (const tool of MCP_TOOLS) {
    toolInputs.set(tool.name, validInputFor(tool));
  }

  let completed = 0;
  const started = performance.now();

  for (let i = 0; i < ITERATIONS; i += 1) {
    if (i % 5 === 0) {
      const index = i / 5;
      const tool = MCP_TOOLS[index % MCP_TOOLS.length];
      if (tool !== undefined) {
        const input = toolInputs.get(tool.name);
        const parsed = tool.inputSchema.safeParse(input);
        if (!parsed.success) {
          throw new Error(`bench input rejected by ${tool.name}`);
        }
        await tool.handler(parsed.data, client);
      }
    } else {
      const endpoint = SDK_ENDPOINTS[i % SDK_ENDPOINTS.length];
      if (endpoint !== undefined) {
        const body = endpoint.method === "GET" || endpoint.method === "DELETE" ? undefined : BODY;
        await client.dispatch(
          endpoint.method,
          endpoint.path,
          paramsFor(endpoint.path),
          { MaxItems: "10" },
          body
        );
      }
    }
    completed += 1;
  }

  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((completed / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: completed }));
}

await main();
