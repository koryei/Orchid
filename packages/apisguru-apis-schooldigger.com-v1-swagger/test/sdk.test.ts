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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1/districts",
      "GET /v1/districts/{id}",
      "GET /v1/rankings/districts/{st}",
      "GET /v1/rankings/schools/{st}",
      "GET /v1/schools",
      "GET /v1/schools/{id}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("districtsGetAllDistricts forwards filters plus credentials", async () => {
    const payload = { districtList: [{ districtID: "0642150" }], numberOfDistricts: 1, numberOfPages: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, appID: "id-1", appKey: "key-1" });
    const result = await client.districtsGetAllDistricts({ st: "CA", city: "Irvine", perPage: 5 });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.schooldigger.com");
    expect(url.pathname).toBe("/v1/districts");
    expect(url.searchParams.get("st")).toBe("CA");
    expect(url.searchParams.get("city")).toBe("Irvine");
    expect(url.searchParams.get("perPage")).toBe("5");
    expect(url.searchParams.get("appID")).toBe("id-1");
    expect(url.searchParams.get("appKey")).toBe("key-1");
  });

  test("districtsGetDistrict fills the path parameter and honours per-call credentials", async () => {
    const { fetch, calls } = mockFetch(() => json({ districtID: "0642150", districtName: "Irvine" }));
    const client = createClient({ fetch });
    const result = await client.districtsGetDistrict({ id: "0642150", appID: "a", appKey: "b" });
    expect(result.districtName).toBe("Irvine");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/districts/0642150");
    expect(url.searchParams.get("appID")).toBe("a");
    expect(url.searchParams.get("appKey")).toBe("b");
  });

  test("rankingsGetRankDistrict and rankingsGetRank hit their state paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ rankYear: 2020, numberOfPages: 1 }));
    const client = new OrchidClient({ fetch, appID: "id", appKey: "key" });
    await client.rankingsGetRankDistrict({ st: "CA", year: 2020, page: 2 });
    await client.rankingsGetRank({ st: "WA", level: "High" });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe("/v1/rankings/districts/CA");
    expect(first.searchParams.get("year")).toBe("2020");
    expect(first.searchParams.get("page")).toBe("2");
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe("/v1/rankings/schools/WA");
    expect(second.searchParams.get("level")).toBe("High");
  });

  test("schoolsGetAllSchools encodes boolean filters and schoolsGetSchool10 fetches one record", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === "/v1/schools" ? json({ numberOfSchools: 0, schoolList: [] }) : json({ schoolid: "064215006903" })
    );
    const client = new OrchidClient({ fetch, appID: "id", appKey: "key" });
    const list = await client.schoolsGetAllSchools({ st: "CA", isCharter: true, q: "irvine" });
    expect(list.numberOfSchools).toBe(0);
    const detail = await client.schoolsGetSchool10({ id: "064215006903" });
    expect(detail.schoolid).toBe("064215006903");
    const listUrl = new URL(calls[0]?.url ?? "");
    expect(listUrl.searchParams.get("isCharter")).toBe("true");
    expect(listUrl.searchParams.get("q")).toBe("irvine");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1/schools/064215006903");
  });

  test("throws when credentials are missing", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.schoolsGetSchool10({ id: "1" })).rejects.toThrow("Missing credentials");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ numberOfDistricts: 3 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2, appID: "i", appKey: "k" });
    await expect(client.districtsGetAllDistricts({ st: "CA" })).resolves.toEqual({ numberOfDistricts: 3 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1, appID: "i", appKey: "k" });
    const error = await client.schoolsGetAllSchools({ st: "CA" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3, appID: "i", appKey: "k" });
    await expect(client.districtsGetAllDistricts({ st: "CA" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0, appID: "i", appKey: "k" });
    await expect(client.districtsGetDistrict({ id: "1" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0, appID: "i", appKey: "k" });
    await expect(client.districtsGetDistrict({ id: "1" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/districts")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient({ baseUrl: "https://example.test" });
    expect(() => httpsClient.buildUrl("/v1/districts/{id}")).toThrow("Missing path parameter: id");
    expect(httpsClient.buildUrl("/v1/districts/{id}", { id: "a b" }).pathname).toBe("/v1/districts/a%20b");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /v1/districts",
      "GET /v1/districts/{id}",
      "GET /v1/rankings/districts/{st}",
      "GET /v1/rankings/schools/{st}",
      "GET /v1/schools",
      "GET /v1/schools/{id}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("districts_get_district handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ districtID: "0642150" }));
    const tools = createMcpTools(new OrchidClient({ fetch, appID: "i", appKey: "k" }));
    const tool = tools.find((entry) => entry.name === "districts_get_district");
    if (!tool) {
      throw new Error("districts_get_district tool missing");
    }
    const result = await tool.handler({ id: "0642150" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"districtID":"0642150"}');
  });

  test("schools_get_all_schools validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, appID: "i", appKey: "k" }));
    const invalid = await server.callTool("schools_get_all_schools", { st: "CA", perPage: 500 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("schools_get_all_schools", { st: "CA" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
