/**
 * Deterministic micro-benchmark for the Tag SDK + MCP dispatch path.
 *
 * Every iteration builds a real request URL for one manifest endpoint (path
 * interpolation, parameter validation, query encoding) and validates an MCP
 * tool input against its Zod schema. Both are the hot paths every SDK call and
 * every MCP tool invocation goes through, and neither touches the network, so
 * the numbers are stable across machines.
 *
 * Prints `{"opsPerSec": number, "iterations": number}` as its last line.
 */
import { OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const DEFAULT_ITERATIONS = 10_000;
const WARMUP = 500;

const SUBSCRIPTION_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
const RESOURCE_GROUP = "orchid-rg";
const SERVICE_NAME = "orchid-apim";
const API_ID = "echo-api";
const OPERATION_ID = "get-echo";
const PRODUCT_ID = "starter";
const TAG_ID = "tag1";

const PATH_PARAMS: Record<string, string> = {
  subscriptionId: SUBSCRIPTION_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
  apiId: API_ID,
  operationId: OPERATION_ID,
  productId: PRODUCT_ID,
  tagId: TAG_ID,
};

const QUERY = { "api-version": "2018-01-01", $top: 10, $skip: 0, $filter: "name eq 'tag1'" };

const TAG_GET_INPUT = {
  subscriptionId: SUBSCRIPTION_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
  tagId: TAG_ID,
};

function readIterations(): number {
  const raw = process.argv[2];
  if (!raw) {
    return DEFAULT_ITERATIONS;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < DEFAULT_ITERATIONS) {
    return DEFAULT_ITERATIONS;
  }
  return Math.floor(parsed);
}

function main(): void {
  const iterations = readIterations();
  const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
  const schemaTool = MCP_TOOLS.find((tool) => tool.name === "tag_get");
  if (!schemaTool) {
    throw new Error("tag_get MCP tool missing");
  }
  const endpointCount = SDK_ENDPOINTS.length;
  const toolCount = MCP_TOOLS.length;

  const dispatch = (index: number): number => {
    const endpoint = SDK_ENDPOINTS[index % endpointCount];
    if (!endpoint) {
      throw new Error("empty endpoint manifest");
    }
    const url = client.buildUrl(endpoint.path, PATH_PARAMS, QUERY);
    const tool = MCP_TOOLS[index % toolCount];
    if (!tool) {
      throw new Error("empty tool catalogue");
    }
    const parsed = schemaTool.inputSchema.safeParse(TAG_GET_INPUT);
    if (!parsed.success) {
      throw new Error("schema rejected a valid tag_get input");
    }
    return url.pathname.length + tool.name.length;
  };

  for (let i = 0; i < WARMUP; i += 1) {
    dispatch(i);
  }

  let checksum = 0;
  const started = performance.now();
  for (let i = 0; i < iterations; i += 1) {
    checksum += dispatch(i);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.max(1, Math.round((iterations * 1000) / Math.max(elapsedMs, 0.001)));

  if (checksum <= 0) {
    throw new Error("benchmark produced no work");
  }
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

main();
