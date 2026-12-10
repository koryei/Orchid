/**
 * Deterministic micro-benchmark for the Balance Platform SDK and MCP server.
 *
 * Every iteration performs real work: URL construction, query serialization,
 * path filling, Zod validation and MCP dispatch against an in-memory mock
 * transport. The last line of stdout is the machine-readable result.
 */
import {
  BalancePlatformClient,
  SDK_ENDPOINTS,
  buildQuery,
  fillPath,
  retryDelayMs,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";

const ITERATIONS = 12_000;

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

const mockFetch = (async (input: string | URL | Request): Promise<Response> => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  if (url.includes("taxForms")) {
    return json({ content: "PDF", contentType: "application/pdf" });
  }
  if (url.includes("sweeps")) {
    return json({ sweeps: [], hasPrevious: false, hasNext: false });
  }
  if (url.includes("transactionRules")) {
    return json({ transactionRules: [] });
  }
  return json({ id: "BENCH-1", legalEntityId: "LE-1", accountHolderId: "AH-1", hasNext: false });
}) as typeof globalThis.fetch;

interface Sample {
  readonly name: string;
  readonly run: () => Promise<unknown> | unknown;
}

async function main(): Promise<void> {
  const client = new BalancePlatformClient({ fetch: mockFetch, maxRetries: 1 });
  const calls: Sample[] = [
    {
      name: "sdk.getAccountHolder",
      run: () => client.getAccountHolder("AH-1"),
    },
    {
      name: "sdk.getBalanceAccount",
      run: () => client.getBalanceAccount("BA-1"),
    },
    {
      name: "sdk.getTaxForm",
      run: () => client.getTaxForm("AH-1", { formType: "US1099k", year: 2024 }),
    },
    {
      name: "sdk.getAllSweepsForBalanceAccount",
      run: () => client.getAllSweepsForBalanceAccount("BA-1", { limit: 5, offset: 5 }),
    },
    {
      name: "sdk.createTransactionRule",
      run: () =>
        client.createTransactionRule({
          type: "blockList",
          description: "bench rule",
          reference: "bench-ref",
        }),
    },
    {
      name: "sdk.buildUrl",
      run: () => client.buildUrl("/balanceAccounts/BA-1/paymentInstruments", { limit: 10 }),
    },
    {
      name: "sdk.fillPath",
      run: () => fillPath("/balanceAccounts/{balanceAccountId}/sweeps/{sweepId}", {
        balanceAccountId: "BA-1",
        sweepId: "SW-1",
      }),
    },
    {
      name: "sdk.buildQuery",
      run: () => buildQuery({ limit: 5, offset: 5, status: ["active", "inactive"] }),
    },
    {
      name: "sdk.retryDelayMs",
      run: () => retryDelayMs(1, 50, "1"),
    },
    {
      name: "mcp.callTool.getAccountHolder",
      run: () => callTool("getAccountHolder", { id: "AH-1" }, client),
    },
    {
      name: "mcp.callTool.getBalanceAccount",
      run: () => callTool("getBalanceAccount", { id: "BA-1" }, client),
    },
    {
      name: "mcp.findTool",
      run: () => findTool("createTransactionRule"),
    },
  ];

  const plan: Array<{ sample: Sample; times: number }> = [];
  const perSample = Math.floor(ITERATIONS / calls.length);
  let planned = 0;
  for (const sample of calls) {
    plan.push({ sample, times: perSample });
    planned += perSample;
  }
  let remainder = ITERATIONS - planned;
  for (let index = 0; remainder > 0; index += 1, remainder -= 1) {
    const entry = plan[index % plan.length];
    if (entry !== undefined) {
      entry.times += 1;
    }
  }

  const timings: Array<{ name: string; opsPerSec: number }> = [];
  let executed = 0;
  const started = performance.now();

  for (const { sample, times } of plan) {
    const sampleStart = performance.now();
    for (let index = 0; index < times; index += 1) {
      await sample.run();
      executed += 1;
    }
    const elapsed = performance.now() - sampleStart;
    timings.push({
      name: sample.name,
      opsPerSec: elapsed > 0 ? Math.round((times / elapsed) * 1000) : 0,
    });
  }

  const totalElapsed = performance.now() - started;
  const opsPerSec = totalElapsed > 0 ? Math.round((executed / totalElapsed) * 1000) : 0;

  const summary: JsonObject = {
    endpoints: SDK_ENDPOINTS.length,
    mcpTools: MCP_TOOLS.length,
    slowest: timings.slice().sort((a, b) => a.opsPerSec - b.opsPerSec)[0]?.name ?? "",
  };
  console.log(JSON.stringify({ samples: timings, ...summary }));
  console.log(JSON.stringify({ opsPerSec, iterations: executed }));
}

await main();
