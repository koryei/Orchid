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
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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
    expect(SDK_ENDPOINTS).toHaveLength(15);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(15);
    expect(SDK_ENDPOINTS.every((e) => e.method === "GET" && e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getSports hits /sports/ and decodes the wrapper", async () => {
    const { fetch, calls } = mockFetch(() => json({ sports: [{ id: "OB_SP9", name: "Football" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.getSports();
    expect(result.sports[0]?.name).toBe("Football");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://sandbox.whapi.com/v2/sportsdata/sports/");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are encoded and filters serialized", async () => {
    const { fetch, calls } = mockFetch(() => json({ events: [] }));
    const client = createClient({ fetch, apiKey: "client-key" });
    await client.getEventsForClass("OB_CL1", {
      fields: ["id", "name"],
      isPublished: "yes",
      offset: 10,
      limit: 5,
      date: "2015-10-10",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/sportsdata/classes/OB_CL1/events/");
    expect(url.searchParams.get("fields")).toBe("id,name");
    expect(url.searchParams.get("isPublished")).toBe("yes");
    expect(url.searchParams.get("offset")).toBe("10");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("date")).toBe("2015-10-10");
    expect(url.searchParams.get("apiKey")).toBe("client-key");
  });

  test("competition id endpoint returns the bare competition object", async () => {
    const competition = { id: "OB_TY1733", name: "Manchester Senior Cup", status: "A" };
    const { fetch, calls } = mockFetch(() => json(competition));
    const client = new OrchidClient({ fetch });
    const result = await client.getCompetition("OB_TY1733", { culture: "de-DE" });
    expect(result).toEqual(competition);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/sportsdata/competitions/OB_TY1733");
    expect(url.searchParams.get("culture")).toBe("de-DE");
  });

  test("getSelections fills both path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ selections: [{ id: "OB_OU3863", name: "Liverpool 2-1", status: "A" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.getSelections("OB_EV2828", "OB_MA2559", { ids: ["OB_OU3863"] });
    expect(result.selections).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/sportsdata/events/OB_EV2828/markets/OB_MA2559/selections/");
    expect(url.searchParams.get("ids")).toBe("OB_OU3863");
  });

  test("per-call api key overrides the client key", async () => {
    const { fetch, calls } = mockFetch(() => json({ sports: [] }));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    await client.getSports({ apiKey: "call-key" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("apiKey")).toBe("call-key");
  });

  test("top bets maps locale and event id query names", async () => {
    const { fetch, calls } = mockFetch(() => json({ bets: [] }));
    const client = new OrchidClient({ fetch });
    await client.getTopBets({ locale: "en-GB", topBetEventId: "OB_EV1", sportIds: ["OB_SP1", "OB_SP2"] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("Locale")).toBe("en-GB");
    expect(url.searchParams.get("param_topBetEventId")).toBe("OB_EV1");
    expect(url.searchParams.get("sportIds")).toBe("OB_SP1,OB_SP2");
  });

  test("markets by group id requires both filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ marketGroups: [] }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.getMarketsByGroupId("OB_TY1733", { marketSort: "", marketGroupId: "OB_MG1" })
    ).rejects.toThrow("marketSort and marketGroupId are required");
    expect(calls).toHaveLength(0);
    await client.getMarketsByGroupId("OB_TY1733", { marketSort: "MR", marketGroupId: "OB_MG1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/sportsdata/competitions/OB_TY1733/marketsByGroupid");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: [{ code: "10070" }] }, 429, { "Retry-After": "0" }) : json({ sports: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSports()).resolves.toEqual({ sports: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: "10000", message: "Server Error" }] }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSports().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errors: [{ code: "10000", message: "Server Error" }] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: "10003" }] }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getSports()).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSports()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getSports({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and path traversal", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/sports/")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ fetch: mockFetch(() => json({})) .fetch });
    await expect(safe.getEvent("../admin")).rejects.toThrow("Invalid path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "a\r\nb" },
    });
    await expect(client.getSports()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(15);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`)).size).toBe(15);
  });

  test("get_sports handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ sports: [{ id: "OB_SP9", name: "Football" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_sports");
    if (!tool) {
      throw new Error("get_sports tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"sports\":[{\"id\":\"OB_SP9\",\"name\":\"Football\"}]}");
  });

  test("get_event handler forwards the event id and validates input", async () => {
    const { fetch, calls } = mockFetch(() => json({ events: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_event", { eventId: "OB/EV1" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("get_event", { eventId: "OB_EV2828", marketCount: 2 });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/sportsdata/events/OB_EV2828");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("marketCount")).toBe("2");
  });

  test("HTTP failures surface as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ errors: [{ code: "10070" }] }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("get_competitions_for_class", { classId: "OB_CL1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(15);
  });
});
