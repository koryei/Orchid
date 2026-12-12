import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Call {
  readonly url: URL;
  readonly method: string;
}

function recordFetch(body: unknown = {}): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url, method: init?.method ?? "GET" });
    return new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return { fetch: fetchImpl, calls };
}

describe("endpoint table invariants", () => {
  test("every row is a unique GET path with a unique spec-shaped operation id", () => {
    const paths = SDK_ENDPOINTS.map((endpoint) => endpoint.path);
    expect(new Set(paths).size).toBe(paths.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.method === "GET")).toBe(true);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const expected = `${endpoint.path.slice(1).replace(/[^a-z0-9]+/gi, "_")}_get`;
      expect(endpoint.operationId.endsWith(expected)).toBe(true);
      expect(endpoint.path.startsWith("/v1/")).toBe(true);
    }
  });

  test("the MCP catalogue mirrors the SDK manifest one tool per endpoint", () => {
    const sdkKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    const ids = MCP_TOOLS.map((tool) => tool.operationId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("path-parameter schemas require their placeholder and reject extras", () => {
    const byPath = new Map(MCP_TOOLS.map((tool) => [tool.path, tool]));
    for (const [path, param] of [
      ["/v1/dams/{dam_id}/results", "dam_id"],
      ["/v1/damsires/{damsire_id}/analysis/distances", "damsire_id"],
      ["/v1/horses/{horse_id}/results", "horse_id"],
      ["/v1/jockeys/{jockey_id}/analysis/owners", "jockey_id"],
      ["/v1/owners/{owner_id}/results", "owner_id"],
      ["/v1/sires/{sire_id}/analysis/classes", "sire_id"],
      ["/v1/trainers/{trainer_id}/results", "trainer_id"],
      ["/v1/results/{race_id}", "race_id"],
      ["/v1/racecards/{race_id}/pro", "race_id"],
      ["/v1/north-america/meets/{meet_id}/entries", "meet_id"],
    ] as const) {
      const tool = byPath.get(path);
      if (!tool) {
        throw new Error(`tool for ${path} missing`);
      }
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
      expect(tool.inputSchema.safeParse({ [param]: "id_1" }).success).toBe(true);
      expect(tool.inputSchema.safeParse({ [param]: "id_1", extra: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ [param]: "a/b" }).success).toBe(false);
    }
  });

  test("empty-schema tools reject any parameter", () => {
    const regions = MCP_TOOLS.find((tool) => tool.path === "/v1/courses/regions");
    if (!regions) {
      throw new Error("regions tool missing");
    }
    expect(regions.inputSchema.safeParse({}).success).toBe(true);
    expect(regions.inputSchema.safeParse({ region: ["gb"] }).success).toBe(false);
  });

  test("optional analysis filters validate their bounds", () => {
    const results = MCP_TOOLS.find((tool) => tool.path === "/v1/results");
    if (!results) {
      throw new Error("results tool missing");
    }
    expect(results.inputSchema.safeParse({}).success).toBe(true);
    expect(results.inputSchema.safeParse({ start_date: "2020-01-01", limit: 50, skip: 0 }).success).toBe(true);
    expect(results.inputSchema.safeParse({ start_date: "01/01/2020" }).success).toBe(false);
    expect(results.inputSchema.safeParse({ limit: 51 }).success).toBe(false);
    expect(results.inputSchema.safeParse({ skip: -1 }).success).toBe(false);
    expect(results.inputSchema.safeParse({ min_distance_y: 1.5 }).success).toBe(false);
    expect(results.inputSchema.safeParse({ region: [] }).success).toBe(false);
  });
});

describe("SDK dispatch across the table", () => {
  test("query-only endpoints build the documented paths", async () => {
    const { fetch, calls } = recordFetch({ query: [], racecards: [] });
    const client = new OrchidClient({ fetch });
    await client.listRacecardsPro({ date: "2024-06-01", region_codes: ["gb"] });
    await client.listRacecardsBigRaces({ start_date: "2024-01-01" });
    await client.listTodaysResults({ limit: 10 });
    await client.listMeets({ skip: 5 });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      "/v1/racecards/pro",
      "/v1/racecards/big-races",
      "/v1/results/today",
      "/v1/north-america/meets",
    ]);
    expect(calls[0]?.url.searchParams.get("date")).toBe("2024-06-01");
    expect(calls[0]?.url.searchParams.getAll("region_codes")).toEqual(["gb"]);
    expect(calls[2]?.url.searchParams.get("limit")).toBe("10");
    expect(calls[3]?.url.searchParams.get("skip")).toBe("5");
  });

  test("path-parameter endpoints substitute every placeholder family", async () => {
    const { fetch, calls } = recordFetch({});
    const client = new OrchidClient({ fetch });
    await client.meetResults("meet_9");
    await client.raceStandard("race_9");
    await client.trainerHorseAgeAnalysis("trn_9", { region: ["gb"] });
    await client.sireResults("sir_9", { limit: 5 });
    await client.damsireClassAnalysis("dsr_9");
    await client.racecardHorseResults("hrs_9", { skip: 2 });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      "/v1/north-america/meets/meet_9/results",
      "/v1/racecards/race_9/standard",
      "/v1/trainers/trn_9/analysis/horse-age",
      "/v1/sires/sir_9/results",
      "/v1/damsires/dsr_9/analysis/classes",
      "/v1/racecards/hrs_9/results",
    ]);
    expect(calls[2]?.url.searchParams.getAll("region")).toEqual(["gb"]);
    expect(calls[3]?.url.searchParams.get("limit")).toBe("5");
    expect(calls[5]?.url.searchParams.get("skip")).toBe("2");
    expect(calls[0]?.method).toBe("GET");
  });

  test("every tool handler reaches its documented path with a valid input", async () => {
    const { fetch, calls } = recordFetch({});
    const tools = createMcpTools(new OrchidClient({ fetch }));
    for (const tool of tools) {
      const param = /\{([^}]+)\}/.exec(tool.path)?.[1];
      const input: Record<string, unknown> = param === undefined ? {} : { [param]: "id_1" };
      if (tool.path.includes("/search")) {
        input.name = "Frankel";
      }
      const result = await tool.handler(input);
      expect(result.isError).toBeUndefined();
    }
    expect(calls.map((call) => call.url.pathname)).toEqual(
      tools.map((tool) => tool.path.replace(/\{[^}]+\}/g, "id_1"))
    );
  });

  test("error responses surface as tool errors and unknown tools are rejected", async () => {
    const failing: FetchLike = async () =>
      new Response(JSON.stringify({ detail: "forbidden" }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      });
    const server = createMcpServer(new OrchidClient({ fetch: failing, maxRetries: 0 }));
    const denied = await server.callTool("list_results", {});
    expect(denied.isError).toBe(true);
    expect(denied.content[0]?.text.startsWith("403:")).toBe(true);
    const unknown = await server.callTool("nope", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
    expect(server.listTools()).toHaveLength(51);
  });
});
