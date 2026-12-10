import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

const BASE = "https://azure-api.sportsdata.io/v3/lol/stats";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(21);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.method === "GET")).toBe(true);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).size).toBe(21);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.path)).toContain("/{format}/BoxScore/{gameid}");
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.path)).toContain("/{format}/Standings/{roundid}");
  });
});

describe("OrchidClient", () => {
  test("teams decodes a JSON array and hits the documented path", async () => {
    const payload = [{ TeamId: 100000165, Name: "Cloud9", Active: true }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const teams = await client.teams();
    expect(teams).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/json/Teams`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the subscription key header and query key", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch, apiKey: "header-key", queryKey: "query-key" });
    await client.venues();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("query-key");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("header-key");
  });

  test("substitutes and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ PlayerId: 100001500, FirstName: "Soren" }));
    const client = new OrchidClient({ fetch });
    const player = await client.player({ playerid: "100001500/../x" });
    expect(player.PlayerId).toBe(100001500);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/lol/stats/json/Player/100001500%2F..%2Fx");
  });

  test("supports the xml format and multi-segment endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.boxScoresByDate({ date: "2019-01-20", format: "xml" });
    await client.standings({ roundid: "100000278" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/lol/stats/xml/BoxScores/2019-01-20");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v3/lol/stats/json/Standings/100000278");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ VenueId: 1 }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.venues()).resolves.toEqual([{ VenueId: 1 }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.champions().catch((err: unknown) => err);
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
    await expect(client.spells()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.items({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects missing path parameters and unsafe base URLs", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await expect(client.playersByTeam({ teamid: "" })).rejects.toThrow("Missing required path parameter: teamid");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/json/Teams")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.teams()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("teams handler executes the SDK call and returns text content", async () => {
    const payload = [{ TeamId: 1, Name: "T1" }];
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const entry = tools.find((candidate) => candidate.name === "teams");
    if (!entry) {
      throw new Error("teams tool missing");
    }
    const result = await entry.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("player", { playerid: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("player", { playerid: "100001500" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(21);
    expect(MCP_SERVER.tools).toHaveLength(21);
    expect(MCP_SERVER.version).toBe("1.0");
  });
});
