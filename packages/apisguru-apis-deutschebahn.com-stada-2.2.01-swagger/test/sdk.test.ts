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

const stationQuery = {
  total: 1,
  limit: 100,
  offset: 0,
  result: [{ number: 8000105, name: "Frankfurt(Main)Hbf", category: 1, federalState: "Hessen" }],
};

const szentraleQuery = {
  total: 1,
  limit: 10,
  offset: 0,
  result: [{ number: 1, name: "3-S-Zentrale Frankfurt", publicPhoneNumber: "+49 69 000" }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /stations",
      "GET /stations/{id}",
      "GET /szentralen",
      "GET /szentralen/{id}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listStations serialises every filter as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(stationQuery));
    const client = new OrchidClient({ fetch });
    const result = await client.listStations({
      offset: 5,
      limit: 50,
      searchstring: "berlin*",
      category: "1-2",
      federalstate: "hamburg",
      eva: 8000105,
      ril: "ABCH",
      logicaloperator: "or",
    });
    expect(result).toEqual(stationQuery);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.deutschebahn.com");
    expect(url.pathname).toBe("/stada/v2/stations");
    expect(url.searchParams.get("offset")).toBe("5");
    expect(url.searchParams.get("limit")).toBe("50");
    expect(url.searchParams.get("searchstring")).toBe("berlin*");
    expect(url.searchParams.get("category")).toBe("1-2");
    expect(url.searchParams.get("federalstate")).toBe("hamburg");
    expect(url.searchParams.get("eva")).toBe("8000105");
    expect(url.searchParams.get("ril")).toBe("ABCH");
    expect(url.searchParams.get("logicaloperator")).toBe("or");
  });

  test("listStations omits undefined filters", async () => {
    const { fetch, calls } = mockFetch(() => json(stationQuery));
    const client = createClient({ fetch });
    await client.listStations();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.search).toBe("");
  });

  test("getStation interpolates and encodes the path id", async () => {
    const { fetch, calls } = mockFetch(() => json(stationQuery));
    const client = new OrchidClient({ fetch });
    const result = await client.getStation(8000105);
    expect(result.result?.[0]?.name).toBe("Frankfurt(Main)Hbf");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/stada/v2/stations/8000105");
  });

  test("getStation rejects non-integer ids before any request", () => {
    const { fetch, calls } = mockFetch(() => json(stationQuery));
    const client = new OrchidClient({ fetch });
    expect(() => client.getStation(1.5)).toThrow("id must be a non-negative integer");
    expect(calls).toHaveLength(0);
  });

  test("listSZentralen forwards pagination and getSZentrale targets the id path", async () => {
    const { fetch, calls } = mockFetch(() => json(szentraleQuery));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.listSZentralen({ offset: 10, limit: 5 });
    await client.getSZentrale(7);
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe("/api/szentralen");
    expect(first.searchParams.get("offset")).toBe("10");
    expect(first.searchParams.get("limit")).toBe("5");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/api/szentralen/7");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ errNo: 429, errMsg: "slow down" }, 429, { "Retry-After": "0" })
        : json(stationQuery)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listStations()).resolves.toEqual(stationQuery);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errNo: 503, errMsg: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSZentralen().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errNo: 503, errMsg: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errNo: 400, errMsg: "bad parameter" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getSZentrale(1)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listStations()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listStations({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/stations")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json(stationQuery));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "value\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.listStations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /stations", "GET /stations/{id}", "GET /szentralen", "GET /szentralen/{id}"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_stations handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(stationQuery));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_stations");
    if (!tool) {
      throw new Error("list_stations tool missing");
    }
    const result = await tool.handler({ federalstate: "Hessen", category: "1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(stationQuery);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("federalstate")).toBe("Hessen");
    expect(url.searchParams.get("category")).toBe("1");
  });

  test("get_station and get_szentrale handlers validate input and report HTTP failures", async () => {
    const { fetch } = mockFetch((url) =>
      url.pathname.endsWith("/stations/1") ? json({ errNo: 404, errMsg: "not found" }, 404) : json(szentraleQuery)
    );
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));

    const invalid = await server.callTool("get_station", { id: -1 });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("get_station", { id: 1 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);

    const ok = await server.callTool("get_szentrale", { id: 3 });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}")).toEqual(szentraleQuery);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
