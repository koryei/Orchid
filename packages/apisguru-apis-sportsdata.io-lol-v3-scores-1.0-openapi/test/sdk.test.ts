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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(16);
    expect(new Set(keys).size).toBe(16);
    expect(keys).toContain("GET /{format}/CompetitionDetails/{competitionid}");
    expect(keys).toContain("GET /{format}/HistoricalMembershipsByTeam/{teamid}");
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "GET")).toBe(true);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("teams defaults to the JSON format and the HTTPS server root", async () => {
    const { fetch, calls } = mockFetch(() => json([{ TeamId: 1, Name: "Fnatic" }]));
    const client = new OrchidClient({ fetch });
    const teams = await client.teams();
    expect(teams).toEqual([{ TeamId: 1, Name: "Fnatic" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/v3/lol/scores/json/Teams");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the subscription key header and honours the xml format", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch, apiKey: "subscription-key" });
    await client.venues({ format: "xml" });
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/v3/lol/scores/xml/Venues");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("subscription-key");
  });

  test("interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([{ GameId: 9 }]));
    const client = new OrchidClient({ fetch });
    const games = await client.gamesByDate("2018-01-13");
    expect(games).toEqual([{ GameId: 9 }]);
    expect(calls[0]?.url).toBe(
      "https://azure-api.sportsdata.io/v3/lol/scores/json/GamesByDate/2018-01-13"
    );

    await client.competitionDetails("100000009");
    expect(calls[1]?.url).toBe(
      "https://azure-api.sportsdata.io/v3/lol/scores/json/CompetitionDetails/100000009"
    );

    await client.player("a b/c");
    expect(calls[2]?.url).toBe(
      "https://azure-api.sportsdata.io/v3/lol/scores/json/Player/a%20b%2Fc"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ TeamId: 2 }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.teams()).resolves.toEqual([{ TeamId: 2 }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.standings("100000138").catch((err: unknown) => err);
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
    await expect(client.players()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.areas()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.seasonTeams("100000023", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and builds same-origin URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/json/Teams")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://azure-api.sportsdata.io/v3/lol/scores" });
    expect(client.buildUrl("/json/Teams").toString()).toBe(
      "https://azure-api.sportsdata.io/v3/lol/scores/json/Teams"
    );
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.teams()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(16);
    expect(new Set(keys).size).toBe(16);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ format: "yaml" }).success).toBe(false);
    }
  });

  test("format-only tool handlers execute the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([{ AreaId: 1, Name: "Europe" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "areas");
    if (!tool) {
      throw new Error("areas tool missing");
    }
    const result = await tool.handler({ format: "json" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"AreaId\":1,\"Name\":\"Europe\"}]");
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/v3/lol/scores/json/Areas");
  });

  test("path-parameter tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("standings", { roundid: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("standings", { roundid: "100000138", format: "xml" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls[0]?.url).toBe(
      "https://azure-api.sportsdata.io/v3/lol/scores/xml/Standings/100000138"
    );
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
  });
});
