import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;

function fastFetch(): FetchLike {
  return async () => new Response('{"Count":0,"Data":[]}', { status: 200 });
}

async function timed(run: () => Promise<unknown>): Promise<number> {
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await run();
  }
  return performance.now() - started;
}

function opsPerSec(ms: number): number {
  return Math.round((ITERATIONS / ms) * 1000);
}

describe("benchmark: SDK and MCP dispatch", () => {
  test(`dispatches ${ITERATIONS} SDK calls`, async () => {
    const client = new OrchidClient({ fetch: fastFetch() });
    const ms = await timed(() => client.getCompany({ shortName: "acme" }));
    expect(opsPerSec(ms)).toBeGreaterThan(0);
  });

  test(`dispatches ${ITERATIONS} URL builds for every endpoint`, async () => {
    const client = createClient();
    const paths = SDK_ENDPOINTS.map((entry) => entry.path.replace(/\{\w+\}/g, "x1"));
    let index = 0;
    const ms = await timed(() => {
      const path = paths[index % paths.length] ?? "/v2/tier2/acme/company";
      index += 1;
      return Promise.resolve(client.buildUrl(path, { offset: 0, count: 25 }));
    });
    expect(opsPerSec(ms)).toBeGreaterThan(0);
  });

  test(`dispatches ${ITERATIONS} MCP tool calls`, async () => {
    const server = createMcpServer(new OrchidClient({ fetch: fastFetch() }));
    const ms = await timed(() => server.callTool("list_areas", { shortName: "acme", offset: 0, count: 10 }));
    expect(opsPerSec(ms)).toBeGreaterThan(0);
  });

  test(`validates ${ITERATIONS} MCP tool schemas`, () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "get_company");
    if (!tool) {
      throw new Error("get_company tool missing");
    }
    const started = performance.now();
    for (let i = 0; i < ITERATIONS; i += 1) {
      tool.inputSchema.safeParse({ shortName: "acme" });
    }
    expect(opsPerSec(performance.now() - started)).toBeGreaterThan(0);
  });
});
