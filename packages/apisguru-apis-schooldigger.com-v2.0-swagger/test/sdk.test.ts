import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v2.0/autocomplete/schools",
      "GET /v2.0/districts",
      "GET /v2.0/districts/{id}",
      "GET /v2.0/rankings/districts/{st}",
      "GET /v2.0/rankings/schools/{st}",
      "GET /v2.0/schools",
      "GET /v2.0/schools/{id}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("autocompleteSchools forwards query filters and credentials", async () => {
    const payload = { schoolMatches: [{ schoolid: "064215006903", schoolName: "Lincoln" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, appId: "client-id", appKey: "client-key" });
    const result = await client.autocompleteSchools({ q: "Lincol", st: "CA", returnCount: 5 });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2.0/autocomplete/schools");
    expect(url.searchParams.get("q")).toBe("Lincol");
    expect(url.searchParams.get("st")).toBe("CA");
    expect(url.searchParams.get("returnCount")).toBe("5");
    expect(url.searchParams.get("appID")).toBe("client-id");
    expect(url.searchParams.get("appKey")).toBe("client-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listDistricts encodes booleans and numbers and honours per-call credentials", async () => {
    const payload = { districtList: [], numberOfDistricts: 0, numberOfPages: 0 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, appId: "client-id", appKey: "client-key" });
    const result = await client.listDistricts({
      st: "CA",
      city: "San Diego",
      distanceMiles: 25,
      isInBoundaryOnly: true,
      page: 2,
      perPage: 20,
      appId: "call-id",
      appKey: "call-key",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2.0/districts");
    expect(url.searchParams.get("st")).toBe("CA");
    expect(url.searchParams.get("city")).toBe("San Diego");
    expect(url.searchParams.get("distanceMiles")).toBe("25");
    expect(url.searchParams.get("isInBoundaryOnly")).toBe("true");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("perPage")).toBe("20");
    expect(url.searchParams.get("appID")).toBe("call-id");
    expect(url.searchParams.get("appKey")).toBe("call-key");
  });

  test("getDistrict interpolates and encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ districtID: "0642150" }));
    const client = new OrchidClient({ fetch, appId: "id", appKey: "key" });
    const district = await client.getDistrict("0642150");
    expect(district.districtID).toBe("0642150");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2.0/districts/0642150");
    expect(url.searchParams.get("appID")).toBe("id");
  });

  test("getDistrict rejects a blank path parameter before sending", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, appId: "id", appKey: "key" });
    const error = await client.getDistrict("").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("rankDistricts and rankSchools hit their templated paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ schoolList: [], districtList: [] }));
    const client = new OrchidClient({ fetch, appId: "id", appKey: "key" });
    await client.rankDistricts("CA", { year: 2018, page: 1 });
    await client.rankSchools("CA", { level: "High", perPage: 5 });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2.0/rankings/districts/CA");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("year")).toBe("2018");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v2.0/rankings/schools/CA");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("level")).toBe("High");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("perPage")).toBe("5");
  });

  test("listSchools forwards every documented filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ schoolList: [], numberOfSchools: 0 }));
    const client = new OrchidClient({ fetch, appId: "id", appKey: "key" });
    await client.listSchools({
      st: "TX",
      q: "Lincoln",
      qSearchSchoolNameOnly: true,
      districtID: "0642150",
      level: "High",
      isCharter: false,
      nearLatitude: 31.7,
      nearLongitude: -106.4,
      distanceMiles: 5,
      sortBy: "-rank",
      includeUnrankedSchoolsInRankSort: true,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2.0/schools");
    expect(url.searchParams.get("st")).toBe("TX");
    expect(url.searchParams.get("q")).toBe("Lincoln");
    expect(url.searchParams.get("qSearchSchoolNameOnly")).toBe("true");
    expect(url.searchParams.get("districtID")).toBe("0642150");
    expect(url.searchParams.get("level")).toBe("High");
    expect(url.searchParams.get("isCharter")).toBe("false");
    expect(url.searchParams.get("nearLatitude")).toBe("31.7");
    expect(url.searchParams.get("nearLongitude")).toBe("-106.4");
    expect(url.searchParams.get("distanceMiles")).toBe("5");
    expect(url.searchParams.get("sortBy")).toBe("-rank");
    expect(url.searchParams.get("includeUnrankedSchoolsInRankSort")).toBe("true");
  });

  test("getSchool returns the full record", async () => {
    const payload = { schoolid: "064215006903", schoolName: "Lincoln Middle" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, appId: "id", appKey: "key" });
    const school = await client.getSchool("064215006903");
    expect(school).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2.0/schools/064215006903");
  });

  test("requires credentials for authenticated calls", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const error = await client.getSchool("064215006903").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
    }
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ schoolid: "1" })
    );
    const client = new OrchidClient({ fetch, appId: "id", appKey: "key", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSchool("1")).resolves.toEqual({ schoolid: "1" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, appId: "id", appKey: "key", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSchool("1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, appId: "id", appKey: "key", maxRetries: 3 });
    await expect(client.getSchool("1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, appId: "id", appKey: "key", maxRetries: 0 });
    await expect(client.getSchool("1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, appId: "id", appKey: "key", maxRetries: 0 });
    await expect(client.getSchool("1", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v2.0/schools")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /v2.0/autocomplete/schools",
      "GET /v2.0/districts",
      "GET /v2.0/districts/{id}",
      "GET /v2.0/rankings/districts/{st}",
      "GET /v2.0/rankings/schools/{st}",
      "GET /v2.0/schools",
      "GET /v2.0/schools/{id}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_school handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ schoolid: "064215006903" }));
    const tools = createMcpTools(new OrchidClient({ fetch, appId: "id", appKey: "key" }));
    const tool = tools.find((entry) => entry.name === "get_school");
    if (!tool) {
      throw new Error("get_school tool missing");
    }
    const result = await tool.handler({ id: "064215006903" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"schoolid":"064215006903"}');
  });

  test("list_schools validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, appId: "id", appKey: "key" }));
    const invalid = await server.callTool("list_schools", { q: "missing state" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("list_schools", { st: "CA" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("list_districts handler sends the parsed query", async () => {
    const { fetch, calls } = mockFetch(() => json({ districtList: [], numberOfDistricts: 0 }));
    const server = createMcpServer(new OrchidClient({ fetch, appId: "id", appKey: "key" }));
    const result = await server.callTool("list_districts", { st: "CA", page: 3 });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("page")).toBe("3");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
