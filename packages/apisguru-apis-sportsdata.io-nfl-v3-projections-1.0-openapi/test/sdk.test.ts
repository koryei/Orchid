import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SLATE = {
  SlateID: 1,
  Operator: "DraftKings",
  OperatorName: "DraftKings",
  OperatorStartTime: "2024-09-08T17:00:00",
  SlateOwnershipProjections: [{ SlateID: 1, PlayerID: 14257, ProjectedOwnershipPercentage: 22.5, IsCaptain: false }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(16);
    expect(new Set(keys).size).toBe(16);
    expect(keys).toContain("GET /{format}/InjuredPlayers");
    expect(keys).toContain("GET /{format}/UpcomingDfsSlateOwnershipProjections");
    expect(keys).toContain("GET /{format}/DfsSlateOwnershipProjectionsBySlateID/{slateId}");
    expect(keys.every((key) => key.startsWith("GET "))).toBe(true);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("injuredPlayers defaults to JSON format and sends the subscription key header", async () => {
    const { fetch, calls } = mockFetch(() => json([{ PlayerID: 14257, Name: "Test Player" }]));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const players = await client.injuredPlayers();
    expect(players).toEqual([{ PlayerID: 14257, Name: "Test Player" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://azure-api.sportsdata.io/v3/nfl/projections/JSON/InjuredPlayers"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("dfsSlatesByWeek fills season and week path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([{ SlateID: 7 }]));
    const client = createClient({ fetch });
    const slates = await client.dfsSlatesByWeek({ season: "2024REG", week: "3" });
    expect(slates).toEqual([{ SlateID: 7 }]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v3/nfl/projections/JSON/DfsSlatesByWeek/2024REG/3"
    );
  });

  test("path parameters are encoded and XML format is honoured", async () => {
    const { fetch, calls } = mockFetch(() => json({ SlateID: 1 }));
    const client = new OrchidClient({ fetch });
    await client.dfsSlateOwnershipProjectionsBySlateid({ format: "XML", slateId: "abc 123" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v3/nfl/projections/XML/DfsSlateOwnershipProjectionsBySlateID/abc%20123"
    );
  });

  test("rejects path traversal attempts before issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await expect(
      client.projectedPlayerSeasonStatsByTeamWAdp({ season: "../../admin", team: "WAS" })
    ).rejects.toThrow('Invalid path parameter "season"');
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ PlayerID: 1 }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.projectedPlayerGameStatsByWeekWInjuriesLineupsDfsSalaries({
      season: "2024REG",
      week: "1",
    })).resolves.toEqual([{ PlayerID: 1 }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.upcomingDfsSlateOwnershipProjections().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.injuredPlayers()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.dfsSlatesByDate({ date: "2017-SEP-25" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.injuredPlayers()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.injuredPlayers({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols in the base URL", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/JSON/InjuredPlayers")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(16);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const paths = MCP_TOOLS.map((tool) => tool.path);
    expect(new Set(paths).size).toBe(16);
  });

  test("injured_players handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ PlayerID: 14257 }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "injured_players");
    if (!tool) {
      throw new Error("injured_players tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"PlayerID":14257}]');
  });

  test("dfs_slates_by_date validates input and forwards the format", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("dfs_slates_by_date", { date: "" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("dfs_slates_by_date", { format: "XML", date: "2017-10-31" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v3/nfl/projections/XML/DfsSlatesByDate/2017-10-31"
    );
  });

  test("tool handlers report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("dfs_slate_ownership_projections_by_slate_id", {
      slateId: "42",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
    expect(server.name).toBe("apisguru-apis-sportsdata.io-nfl-v3-projections-1.0-openapi");
  });
});
