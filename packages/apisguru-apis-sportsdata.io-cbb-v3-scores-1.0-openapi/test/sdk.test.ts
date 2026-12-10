import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const baseUrl = "https://azure-api.sportsdata.io/v3/cbb/scores";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(20);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toContain("GET /{format}/Games/{season}");
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toContain(
      "GET /{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("teams hits the teams endpoint and decodes the JSON array", async () => {
    const { fetch, calls } = mockFetch(() => json([{ TeamID: 1, Key: "DUKE", Name: "Duke" }]));
    const client = new OrchidClient({ fetch });
    const teams = await client.teams();
    expect(teams).toHaveLength(1);
    expect(teams[0]?.TeamID).toBe(1);
    expect(teams[0]?.Key).toBe("DUKE");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${baseUrl}/JSON/teams`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the subscription key header or query parameter depending on authMode", async () => {
    const headerMock = mockFetch(() => json([]));
    await createClient({ fetch: headerMock.fetch, apiKey: "secret-key" }).teams();
    expect(headerMock.calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(new URL(headerMock.calls[0]?.url ?? "").searchParams.get("key")).toBeNull();

    const queryMock = mockFetch(() => json([]));
    await createClient({ fetch: queryMock.fetch, apiKey: "secret-key", authMode: "query" }).teams();
    expect(queryMock.calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBeNull();
    expect(new URL(queryMock.calls[0]?.url ?? "").searchParams.get("key")).toBe("secret-key");
  });

  test("substitutes path parameters and honours the XML format option", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.schedules({ season: "2019POST" }, { format: "xml" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/cbb/scores/XML/Games/2019POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/xml");
  });

  test("teamGameLogsBySeason encodes every path segment", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    await new OrchidClient({ fetch }).teamGameLogsBySeason({ season: "2020", teamid: "1", numberofgames: "all" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/cbb/scores/JSON/TeamGameStatsBySeason/2020/1/all");
  });

  test("rejects unsafe path parameters", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json([])).fetch });
    expect(() => client.buildUrl("/{format}/Games/{season}", { format: "JSON", season: "../admin" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/{format}/Games/{season}", { format: "JSON" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(true)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.areGamesInProgress()).resolves.toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.currentSeason().catch((err: unknown) => err);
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
    await expect(client.stadiums()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.injuredPlayers()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.teamsBasic({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test", fetch: mockFetch(() => json([])).fetch });
    expect(() => client.buildUrl("/{format}/teams", { format: "JSON" })).toThrow("Unsupported protocol");
    const injecting = new OrchidClient({
      fetch: mockFetch(() => json([])).fetch,
      headers: { "X-Bad": "value\r\nHost: evil" },
    });
    await expect(injecting.teams()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(20);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(20);
  });

  test("teams handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ TeamID: 7, Key: "UK" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "teams");
    if (!tool) {
      throw new Error("teams tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"TeamID\":7,\"Key\":\"UK\"}]");
  });

  test("schedules handler validates input and forwards path params", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("schedules", { season: "" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("schedules", { season: "2020", format: "xml" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/cbb/scores/XML/Games/2020");
  });

  test("HTTP failures are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("player_details_by_player", { playerid: "60003802" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(20);
  });
});
