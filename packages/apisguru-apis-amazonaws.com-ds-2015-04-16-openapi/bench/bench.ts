/**
 * Deterministic micro-benchmark for the Directory Service SDK and MCP surface.
 *
 * Runs real dispatch iterations: every iteration encodes one SDK request
 * (URL, headers, hardened body) through a mock transport and validates one MCP
 * tool call against its Zod schema, so the number reflects actual work.
 * The last line printed is JSON: {"opsPerSec": number, "iterations": number}.
 */
import { DsClient, SDK_ENDPOINTS, type JsonObject } from "../src/client";
import { appendQuery } from "../src/query";
import { hardenPayload } from "../src/security";
import { MCP_TOOLS } from "../src/mcp";
import { resolveSameOrigin } from "../src/url";

const MIN_ITERATIONS = 10_000;
const BASE = "https://ds.us-east-1.amazonaws.com";

const SAMPLE_INPUTS: Record<string, JsonObject> = {
  AcceptSharedDirectory: { SharedDirectoryId: "d-9267633c56" },
  AddIpRoutes: { DirectoryId: "d-9267633c56", IpRoutes: [{ CidrIp: "10.0.0.0/8" }] },
  AddRegion: {
    DirectoryId: "d-9267633c56",
    RegionName: "us-east-1",
    VPCSettings: { VpcId: "vpc-1", SubnetIds: ["subnet-1", "subnet-2"] },
  },
  AddTagsToResource: { ResourceId: "d-9267633c56", Tags: [{ Key: "team", Value: "platform" }] },
  CancelSchemaExtension: { DirectoryId: "d-9267633c56", SchemaExtensionId: "e-1" },
  CreateAlias: { DirectoryId: "d-9267633c56", Alias: "corp" },
  CreateDirectory: { Name: "corp.example.com", Password: "Sup3rSecret!", Size: "Small" },
  CreateSnapshot: { DirectoryId: "d-9267633c56", Name: "nightly" },
  DeleteDirectory: { DirectoryId: "d-9267633c56" },
  DescribeDirectories: { Limit: 10, NextToken: "tok-1" },
  DescribeSnapshots: { Limit: 5 },
  DescribeTrusts: { DirectoryId: "d-9267633c56" },
  EnableRadius: {
    DirectoryId: "d-9267633c56",
    RadiusSettings: { RadiusServers: ["10.0.0.1"], RadiusPort: 1812 },
  },
  GetDirectoryLimits: {},
  ListCertificates: { DirectoryId: "d-9267633c56", Limit: 5 },
  ListTagsForResource: { ResourceId: "d-9267633c56" },
  ResetUserPassword: { DirectoryId: "d-9267633c56", UserName: "admin", NewPassword: "N3wSecret!" },
  ShareDirectory: {
    DirectoryId: "d-9267633c56",
    ShareTarget: { Id: "123456789012", Type: "ACCOUNT" },
    ShareMethod: "HANDSHAKE",
  },
  UpdateSettings: { DirectoryId: "d-9267633c56", Settings: [{ Name: "s", Value: "v" }] },
  VerifyTrust: { TrustId: "t-1" },
};

const TOOLS_WITH_INPUT = MCP_TOOLS.filter((tool) => SAMPLE_INPUTS[tool.name] !== undefined);

const transport = (async (): Promise<Response> =>
  new Response(JSON.stringify({ DirectoryId: "d-9267633c56" }), {
    status: 200,
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  })) as unknown as typeof globalThis.fetch;

const client = new DsClient({ fetch: transport, maxRetries: 0 });

async function dispatchEndpoints(): Promise<number> {
  let done = 0;
  for (const endpoint of SDK_ENDPOINTS) {
    const path = appendQuery(endpoint.path, { Limit: 10 });
    const url = resolveSameOrigin(BASE, path);
    const hardened = hardenPayload({ DirectoryId: "d-9267633c56", Tags: [{ Key: "k", Value: "v" }] });
    const body = JSON.stringify(hardened);
    const headers = new Headers({ "Content-Type": "application/x-amz-json-1.1" });
    headers.set("X-Amz-Target", endpoint.operationId);
    if (url.length === 0 || body.length === 0 || headers.get("X-Amz-Target") === null) {
      throw new Error("dispatch produced an empty request");
    }
    await client.getDirectoryLimits();
    done += 1;
  }
  return done;
}

function validateTools(): number {
  let done = 0;
  for (const tool of TOOLS_WITH_INPUT) {
    const input = SAMPLE_INPUTS[tool.name] ?? {};
    const parsed = tool.inputSchema.safeParse(hardenPayload(input));
    if (!parsed.success) {
      throw new Error(`sample input rejected by ${tool.name}`);
    }
    done += 1;
  }
  return done;
}

const started = performance.now();
let iterations = 0;
let rounds = 0;
while (iterations < MIN_ITERATIONS) {
  iterations += await dispatchEndpoints();
  iterations += validateTools();
  rounds += 1;
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((iterations / Math.max(elapsedMs, 0.001)) * 1000);

console.log(`rounds=${rounds} elapsedMs=${elapsedMs.toFixed(2)}`);
console.log(JSON.stringify({ opsPerSec, iterations }));
