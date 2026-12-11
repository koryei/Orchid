/**
 * Deterministic micro-benchmark for the Inspector2 SDK and MCP dispatch.
 *
 * Measures in-memory work only (routing, URL building, payload sanitisation,
 * Zod validation) against a stub transport, and prints a single JSON line:
 * `{"opsPerSec": number, "iterations": number}`.
 */
import { Inspector2Client, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, callTool } from "../src/mcp";

const ITERATIONS = 12_000;
const RESOURCE_ARN = "arn:aws:ecr:us-east-1:123456789012:repository/app";
const ACCOUNT = "123456789012";

/** Instant transport: every request resolves to an empty JSON object. */
function stubFetch(): typeof globalThis.fetch {
  const impl = async (_input: string | URL | Request, _init?: RequestInit): Promise<Response> =>
    new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
  return impl as typeof globalThis.fetch;
}

/** Representative inputs cycled through the SDK and MCP surfaces. */
const SAMPLES: ReadonlyArray<readonly [string, Record<string, unknown>]> = [
  ["getMember", { accountId: ACCOUNT }],
  ["listFindings", { maxResults: 25, nextToken: "t", filterCriteria: {} }],
  ["listTagsForResource", { resourceArn: RESOURCE_ARN }],
  ["untagResource", { resourceArn: RESOURCE_ARN, tagKeys: ["k1", "k2"] }],
  ["getEncryptionKey", { resourceType: "AWS_ECR_REPOSITORY", scanType: "PACKAGE" }],
  ["updateOrganizationConfiguration", { autoEnable: { ec2: true, ecr: true } }],
];

const MCP_SAMPLES: ReadonlyArray<readonly [string, Record<string, unknown>]> = [
  ["GetMember", { accountId: ACCOUNT }],
  ["ListFindings", { maxResults: 25 }],
  ["ListTagsForResource", { resourceArn: RESOURCE_ARN }],
  ["UntagResource", { resourceArn: RESOURCE_ARN, tagKeys: ["k1"] }],
  ["GetEncryptionKey", { resourceType: "AWS_ECR_REPOSITORY", scanType: "PACKAGE" }],
  ["UpdateOrganizationConfiguration", { autoEnable: { ec2: true, ecr: true } }],
];

async function main(): Promise<void> {
  const client = new Inspector2Client({ fetch: stubFetch(), maxRetries: 0 });
  const calls: Array<() => Promise<unknown>> = [];

  for (const [method, input] of SAMPLES) {
    calls.push(() => {
      const fn = (client as unknown as Record<string, (arg: unknown) => Promise<unknown>>)[method];
      return fn === undefined ? Promise.resolve() : fn.call(client, input);
    });
  }
  for (const [name, input] of MCP_SAMPLES) {
    calls.push(() => callTool(name, input, client));
  }
  calls.push(() => Promise.resolve(client.buildUrl("/findings/list", { maxResults: 10 })));
  calls.push(() => Promise.resolve(SDK_ENDPOINTS.length));
  calls.push(() => Promise.resolve(MCP_TOOLS.length));

  // Warm-up keeps the measurement out of JIT compilation.
  for (let i = 0; i < 200; i += 1) {
    await calls[i % calls.length]?.();
  }

  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await calls[i % calls.length]?.();
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);

  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
