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

describe("SDK endpoint manifest", () => {
  test("covers all 30 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(30);
    expect(SDK_ENDPOINTS.every((e) => e.method === "GET")).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.some((e) => e.path === "/{format}/BoxScore/{gameid}")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("teamsActive hits /{format}/teams and decodes a JSON array", async () => {
    const teams = [{ TeamID: 1, Key: "TOR", City: "Toronto", Name: "Maple Leafs" }];
    const { fetch, calls } = mockFetch(() => json(teams));
    const client = new OrchidClient({ fetch });
    const result = await client.teamsActive();
    expect(result).toEqual(teams);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/v3/nhl/stats/JSON/teams");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the subscription key header and supports the query key mode", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    await createClient({ fetch, apiKey: "secret-key" }).standings("2019");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBeNull();

    const queryMode = mockFetch(() => json([]));
    await createClient({ fetch: queryMode.fetch, apiKey: "secret-key", apiKeyInQuery: true }).standings("2019");
    expect(queryMode.calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBeNull();
    expect(new URL(queryMode.calls[0]?.url ?? "").searchParams.get("key")).toBe("secret-key");
  });

  test("interpolates path parameters and the format segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ GameID: 14620 }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/nhl/" });
    await client.boxScore("14620", "XML");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/nhl/XML/BoxScore/14620");
  });

  test("encodes hostile path segments instead of allowing traversal", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.playersByTeam("../admin?x=1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/nhl/stats/JSON/Players/..%2Fadmin%3Fx%3D1");
    expect(url.searchParams.get("x")).toBeNull();
  });

  test("multi-segment endpoints build the full path", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.playerGameLogsBySeason("2019POST", "30000651", "all");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v3/nhl/stats/JSON/PlayerGameStatsBySeason/2019POST/30000651/all"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ TeamID: 1 }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.teamsActive()).resolves.toEqual([{ TeamID: 1 }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.news().catch((err: unknown) => err);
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
    await expect(client.currentSeason()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.stadiums()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.areGamesInProgress(undefined, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header values", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/JSON/News")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" }, maxRetries: 0 });
    await expect(client.news()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(30);
    for (const tool of MCP_TOOLS) {
      expect(tool.method).toBe("GET");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool catalogue covers every SDK endpoint", () => {
    const sdk = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdk.has(`${tool.method} ${tool.path}`)).toBe(true);
    }
    const formatOnly = MCP_TOOLS.filter((tool) => !tool.path.split("/").includes("{date}") && !/\{[a-z]/i.test(tool.path.split("/{format}")[1] ?? ""));
    expect(formatOnly.length).toBeGreaterThan(0);
    expect(formatOnly.every((tool) => tool.inputSchema.safeParse({}).success)).toBe(true);
    const withParams = MCP_TOOLS.find((tool) => tool.name === "box_score");
    expect(withParams?.inputSchema.safeParse({}).success).toBe(false);
  });

  test("teams_active handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ TeamID: 1, Key: "TOR" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "teams_active");
    if (!tool) {
      throw new Error("teams_active tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"TeamID\":1,\"Key\":\"TOR\"}]");
  });

  test("box_score validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("box_score", { gameid: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("box_score", { gameid: "14620" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(30);
  });
});
