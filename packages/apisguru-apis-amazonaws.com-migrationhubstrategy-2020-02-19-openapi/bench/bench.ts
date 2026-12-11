/**
 * Deterministic micro-benchmark: SDK request dispatch plus MCP tool dispatch
 * over an in-memory transport. Prints JSON metrics on the last line.
 */
import { MigrationHubStrategyClient } from "../src/client";
import { MCP_TOOLS, callTool } from "../src/mcp";

const ITERATIONS = 12_000;
const BASE = "https://migrationhub-strategy.us-east-1.amazonaws.com";

const payload = JSON.stringify({
  id: "bench-id",
  nextToken: "bench-token",
  serverDetail: { id: "srv-bench", name: "bench" },
  Collectors: [],
});

const benchFetch = (async (input: RequestInfo | URL): Promise<Response> => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  if (!url.startsWith(BASE)) {
    throw new Error(`unexpected URL in benchmark: ${url}`);
  }
  return new Response(payload, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}) as typeof globalThis.fetch;

const client = new MigrationHubStrategyClient({
  fetch: benchFetch,
  maxRetries: 0,
  timeoutMs: 5_000,
});

const toolNames = MCP_TOOLS.map((tool) => tool.name);
const toolInputs: Record<string, Record<string, unknown>> = {
  GetApplicationComponentDetails: { applicationComponentId: "cmp-1" },
  GetApplicationComponentStrategies: { applicationComponentId: "cmp-1" },
  GetAssessment: { id: "asm-1" },
  GetImportFileTask: { id: "task-1" },
  GetRecommendationReportDetails: { id: "rep-1" },
  GetServerDetails: { serverId: "srv-1" },
  GetServerStrategies: { serverId: "srv-1" },
  ListApplicationComponents: { maxResults: 10 },
  ListCollectors: { maxResults: 10 },
  ListImportFileTask: { maxResults: 10 },
  ListServers: { maxResults: 10 },
  PutPortfolioPreferences: { applicationMode: "ALL" },
  StartAssessment: { assessmentTargets: [] },
  StartImportFileTask: {
    S3Bucket: "migrationhub-strategy-bucket",
    name: "bench-import",
    s3key: "input/servers.csv",
  },
  StartRecommendationReportGeneration: { outputFormat: "Json" },
  StopAssessment: { assessmentId: "asm-1" },
  UpdateApplicationComponentConfig: { applicationComponentId: "cmp-1" },
  UpdateServerConfig: { serverId: "srv-1" },
};

const start = performance.now();
let completed = 0;

for (let i = 0; i < ITERATIONS; i += 1) {
  const name = toolNames[i % toolNames.length] ?? "GetPortfolioSummary";
  await client.getAssessment({ id: "asm-1" });
  await callTool(name, toolInputs[name] ?? {}, client);
  completed += 2;
}

const elapsedMs = performance.now() - start;
const opsPerSec = Math.round((completed / elapsedMs) * 1000);

console.log(
  JSON.stringify({ opsPerSec, iterations: completed, elapsedMs: Math.round(elapsedMs) })
);
