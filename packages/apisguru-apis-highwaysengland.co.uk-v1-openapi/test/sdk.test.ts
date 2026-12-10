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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v{version}/areas",
      "GET /v{version}/areas/{area_Ids}",
      "GET /v{version}/quality/daily",
      "GET /v{version}/quality/overall",
      "GET /v{version}/reports/{report_type}",
      "GET /v{version}/reports/{start_date}/to/{end_date}/{report_type}",
      "GET /v{version}/sites",
      "GET /v{version}/sites/{site_Ids}",
      "GET /v{version}/sitetypes",
      "GET /v{version}/sitetypes/{siteType_Id}/sites",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("areasGet requests the versioned areas path", async () => {
    const payload = { row_count: 1, areas: [{ Id: "1", Name: "Area 1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.areasGet();
    expect(result).toEqual(payload);
    expect(calls[0]?.url).toBe("https://webtris.highwaysengland.co.uk/api/v1/areas");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("areasGetByIds joins ids and honours a custom base URL and version", async () => {
    const { fetch, calls } = mockFetch(() => json({ areas: [], row_count: 0 }));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/", version: "2" });
    await client.areasGetByIds([1, 2, 3]);
    expect(calls[0]?.url).toBe("https://example.test/api/v2/areas/1%2C2%2C3");
  });

  test("qualityGetDaily forwards siteId, start_date and end_date", async () => {
    const payload = { row_count: 2, Qualities: [{ Date: "2016-01-31T00:00:00", Quality: 90 }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const result = await new OrchidClient({ fetch }).qualityGetDaily(42, "31012016", "01022016");
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/quality/daily");
    expect(url.searchParams.get("siteId")).toBe("42");
    expect(url.searchParams.get("start_date")).toBe("31012016");
    expect(url.searchParams.get("end_date")).toBe("01022016");
  });

  test("qualityGetOverall passes a comma separated site list", async () => {
    const { fetch, calls } = mockFetch(() => json({ data_quality: 88, row_count: 1 }));
    await new OrchidClient({ fetch }).qualityGetOverall("1,2", "31012016", "01022016");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/quality/overall");
    expect(url.searchParams.get("sites")).toBe("1,2");
  });

  test("reportsIndex sends path and paging query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Rows: [] }));
    await new OrchidClient({ fetch }).reportsIndex("Daily", {
      sites: "1,2",
      start_date: "31012016",
      end_date: "01022016",
      page: 0,
      page_size: 50,
      reportSubTypeId: 2,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/reports/Daily");
    expect(url.searchParams.get("sites")).toBe("1,2");
    expect(url.searchParams.get("page")).toBe("0");
    expect(url.searchParams.get("page_size")).toBe("50");
    expect(url.searchParams.get("reportSubTypeId")).toBe("2");
  });

  test("reportsIndexByDateRange fills every path placeholder", async () => {
    const { fetch, calls } = mockFetch(() => json({ Rows: [] }));
    await new OrchidClient({ fetch }).reportsIndexByDateRange("31012016", "01022016", "Monthly", {
      sites: "9",
      start_date: "31012016",
      end_date: "01022016",
      page: 1,
      page_size: 10,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/reports/31012016/to/01022016/Monthly");
    expect(url.searchParams.get("page")).toBe("1");
    expect(url.searchParams.has("reportSubTypeId")).toBe(false);
  });

  test("sitesIndex and sitesGetSelected decode site envelopes", async () => {
    const { fetch, calls } = mockFetch(() => json({ row_count: 1, sites: [{ Id: "1", Name: "M1" }] }));
    const client = new OrchidClient({ fetch });
    const all = await client.sitesIndex();
    const one = await client.sitesGetSelected("1");
    expect(all.row_count).toBe(1);
    expect(one.sites?.[0]?.Name).toBe("M1");
    expect(calls[1]?.url).toBe("https://webtris.highwaysengland.co.uk/api/v1/sites/1");
  });

  test("siteTypesIndex and siteTypesGetSites hit their layers", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/sitetypes")
        ? json({ row_count: 1, sitetypes: [{ Id: "1", Description: "MIDAS" }] })
        : json({ Sites: [{ Id: ["1"], Active: [true] }] })
    );
    const client = new OrchidClient({ fetch });
    const types = await client.siteTypesIndex();
    const layer = await client.siteTypesGetSites(1);
    expect(types.sitetypes?.[0]?.Description).toBe("MIDAS");
    expect(layer.Sites?.[0]?.Active).toEqual([true]);
    expect(calls[1]?.url).toBe("https://webtris.highwaysengland.co.uk/api/v1/sitetypes/1/sites");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ areas: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.areasGet()).resolves.toEqual({ areas: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.sitesIndex().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.areasGet()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.sitesIndex()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.areasGet({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and missing path params", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v{version}/areas")).toThrow("Unsupported protocol");
    expect(() => new OrchidClient().buildUrl("/v{version}/sites/{site_Ids}")).toThrow(
      "Missing path parameter: site_Ids"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ areas: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.areasGet()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("areas_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ areas: [{ Id: "1" }], row_count: 1 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "areas_get");
    if (!tool) {
      throw new Error("areas_get tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"areas\":[{\"Id\":\"1\"}],\"row_count\":1}");
  });

  test("sitetypes_get_sites validates input and forwards the layer id", async () => {
    const { fetch, calls } = mockFetch(() => json({ Sites: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("sitetypes_get_sites", { siteType_Id: "1" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("sitetypes_get_sites", { siteType_Id: 2 });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.url).toBe("https://webtris.highwaysengland.co.uk/api/v1/sitetypes/2/sites");
  });

  test("quality_get_daily handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("quality_get_daily", {
      siteId: "1",
      start_date: "31012016",
      end_date: "01022016",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("version override is applied to the request path", async () => {
    const { fetch, calls } = mockFetch(() => json({ areas: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("areas_get", { version: "3" });
    expect(calls[0]?.url).toBe("https://webtris.highwaysengland.co.uk/api/v3/areas");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
