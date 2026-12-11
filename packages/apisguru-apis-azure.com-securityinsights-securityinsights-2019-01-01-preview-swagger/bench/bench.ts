/**
 * Deterministic micro-benchmark for the Security Insights SDK + MCP dispatch.
 *
 * Runs at least 10,000 real dispatches (8,000 SDK calls + 2,000 MCP tool calls)
 * over an in-memory mock transport and prints `{"opsPerSec": N, "iterations": M}`
 * as the last stdout line.
 */

import { OrchidClient, type CallArgs, type FetchLike, type WorkspaceScope } from "../src/client";
import { createMcpServer } from "../src/mcp";

const scope: WorkspaceScope = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "benchRg",
  operationalInsightsResourceProvider: "Microsoft.OperationalInsights",
  workspaceName: "benchWorkspace",
};

const SDK_ITERATIONS = 8_000;
const MCP_ITERATIONS = 2_000;

const payloads: Record<string, unknown> = {
  cases: { value: [{ name: "case1", properties: { title: "Bench", severity: "High", status: "New" } }] },
  bookmarks: { value: [{ name: "bk1", properties: { displayName: "Bench bookmark", query: "SecurityEvent" } }] },
  alertRules: { value: [{ name: "rule1", kind: "Fusion", properties: { enabled: true } }] },
  entities: { value: [{ name: "entity1", kind: "SecurityAlert" }] },
  operations: { value: [{ name: "Microsoft.SecurityInsights/operations/read" }] },
  settings: { kind: "UebaSettings", properties: { isEnabled: true } },
};

function benchFetch(): FetchLike {
  return async (input) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const last = url.pathname.slice(url.pathname.lastIndexOf("/") + 1);
    let body: unknown = { value: [] };
    if (url.pathname.endsWith("/cases")) body = payloads.cases;
    else if (url.pathname.endsWith("/bookmarks")) body = payloads.bookmarks;
    else if (url.pathname.endsWith("/alertRules")) body = payloads.alertRules;
    else if (url.pathname.endsWith("/entities")) body = payloads.entities;
    else if (url.pathname.endsWith("/operations")) body = payloads.operations;
    else if (url.pathname.includes("/settings/")) body = payloads.settings;
    else body = { value: [{ name: last }] };
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
}

const SDK_CALLS: readonly (readonly [string, CallArgs])[] = [
  ["Cases_List", { query: { top: 10, filter: "properties/status eq 'New'" } }],
  ["Bookmarks_Get", { params: { bookmarkId: "bk-1" } }],
  ["AlertRules_List", {}],
  ["Entities_List", {}],
  ["ProductSettings_Get", { params: { settingsName: "UEBA" } }],
];

async function measureSdk(): Promise<number> {
  const client = new OrchidClient({ fetch: benchFetch(), scope, token: "bench-token" });
  const started = performance.now();
  for (let index = 0; index < SDK_ITERATIONS; index += 1) {
    const entry = SDK_CALLS[index % SDK_CALLS.length];
    if (!entry) {
      throw new Error("empty SDK call table");
    }
    await client.call(entry[0], entry[1]);
  }
  return performance.now() - started;
}

async function measureMcp(): Promise<number> {
  const server = createMcpServer(new OrchidClient({ fetch: benchFetch(), scope, token: "bench-token" }));
  const tools = ["cases_list", "bookmarks_list", "alert_rules_list", "entities_list"];
  const started = performance.now();
  for (let index = 0; index < MCP_ITERATIONS; index += 1) {
    const name = tools[index % tools.length] ?? "cases_list";
    const result = await server.callTool(name, scope);
    if (result.isError === true) {
      throw new Error(`MCP dispatch failed for ${name}`);
    }
  }
  return performance.now() - started;
}

const sdkMs = await measureSdk();
const mcpMs = await measureMcp();
const iterations = SDK_ITERATIONS + MCP_ITERATIONS;
const totalMs = sdkMs + mcpMs;
const opsPerSec = Math.round((iterations / totalMs) * 1_000);

process.stdout.write(`${JSON.stringify({ opsPerSec, iterations })}\n`);
