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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1/{location}:fetchMultiDailyMetricsTimeSeries",
      "GET /v1/{name}:getDailyMetricsTimeSeries",
      "GET /v1/{parent}/searchkeywords/impressions/monthly",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("fetchMultiDailyMetricsTimeSeries builds repeated metric and date params", async () => {
    const payload = { multiDailyMetricTimeSeries: [{ dailyMetricTimeSeries: [] }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.fetchMultiDailyMetricsTimeSeries({
      location: "locations/12345",
      dailyMetrics: ["WEBSITE_CLICKS", "CALL_CLICKS"],
      dailyRange: { startDate: { year: 2022, month: 1, day: 1 }, endDate: { year: 2022, month: 3, day: 31 } },
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://businessprofileperformance.googleapis.com");
    expect(url.pathname).toBe("/v1/locations/12345:fetchMultiDailyMetricsTimeSeries");
    expect(url.searchParams.get("dailyMetrics")).toBe("WEBSITE_CLICKS,CALL_CLICKS");
    expect(url.searchParams.get("dailyRange.startDate.year")).toBe("2022");
    expect(url.searchParams.get("dailyRange.endDate.day")).toBe("31");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getDailyMetricsTimeSeries sends metric, range and sub-entity params", async () => {
    const payload = { timeSeries: { datedValues: [{ date: { year: 2022 }, value: "7" }] } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.getDailyMetricsTimeSeries({
      name: "locations/999",
      dailyMetric: "WEBSITE_CLICKS",
      dailyRange: { startDate: { year: 2022, month: 1, day: 1 } },
      dailySubEntityType: { dayOfWeek: "MONDAY", timeOfDay: { hours: 13, minutes: 34, seconds: 20, nanos: 5 } },
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/locations/999:getDailyMetricsTimeSeries");
    expect(url.searchParams.get("dailyMetric")).toBe("WEBSITE_CLICKS");
    expect(url.searchParams.get("dailyRange.startDate.month")).toBe("1");
    expect(url.searchParams.get("dailySubEntityType.dayOfWeek")).toBe("MONDAY");
    expect(url.searchParams.get("dailySubEntityType.timeOfDay.hours")).toBe("13");
    expect(url.searchParams.get("dailySubEntityType.timeOfDay.nanos")).toBe("5");
  });

  test("listSearchKeywordImpressionsMonthly sends paging and month range", async () => {
    const payload = {
      nextPageToken: "next",
      searchKeywordsCounts: [{ searchKeyword: "coffee", insightsValue: { value: "12" } }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.listSearchKeywordImpressionsMonthly({
      parent: "locations/1",
      monthlyRange: { startMonth: { year: 2022, month: 1 }, endMonth: { year: 2022, month: 3 } },
      pageSize: 50,
      pageToken: "token",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/locations/1/searchkeywords/impressions/monthly");
    expect(url.searchParams.get("pageSize")).toBe("50");
    expect(url.searchParams.get("pageToken")).toBe("token");
    expect(url.searchParams.get("monthlyRange.endMonth.month")).toBe("3");
  });

  test("forwards common Google params, API key and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, apiKey: "client-key", accessToken: "bearer-token" });
    await client.getDailyMetricsTimeSeries({
      name: "locations/1",
      alt: "json",
      prettyPrint: true,
      quotaUser: "quota",
      uploadType: "media",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("quota");
    expect(url.searchParams.get("uploadType")).toBe("media");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer bearer-token");
  });

  test("per-call key overrides the client key", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    await client.fetchMultiDailyMetricsTimeSeries({ location: "locations/1", key: "call-key" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("call-key");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({})
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getDailyMetricsTimeSeries({ name: "locations/1" })).resolves.toEqual({});
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getDailyMetricsTimeSeries({ name: "locations/1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 403 } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listSearchKeywordImpressionsMonthly({ parent: "locations/1" })).rejects.toThrow(
      "HTTP 403"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getDailyMetricsTimeSeries({ name: "locations/1" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getDailyMetricsTimeSeries({ name: "locations/1" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/locations/1:getDailyMetricsTimeSeries")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.getDailyMetricsTimeSeries({ name: "locations/1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects path traversal segments and encodes unsafe characters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    expect(() => client.getDailyMetricsTimeSeries({ name: "../../etc/passwd" })).toThrow(
      "Invalid path parameter segment"
    );
    await client.getDailyMetricsTimeSeries({ name: "locations/a b?c" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/locations/a%20b%3Fc:getDailyMetricsTimeSeries");
    expect(url.search).toBe("");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /v1/{location}:fetchMultiDailyMetricsTimeSeries",
      "GET /v1/{name}:getDailyMetricsTimeSeries",
      "GET /v1/{parent}/searchkeywords/impressions/monthly",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_daily_metrics_time_series handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ timeSeries: { datedValues: [] } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_daily_metrics_time_series");
    if (!tool) {
      throw new Error("get_daily_metrics_time_series tool missing");
    }
    const result = await tool.handler({ name: "locations/42", dailyMetric: "CALL_CLICKS" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"timeSeries\":{\"datedValues\":[]}}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("dailyMetric")).toBe("CALL_CLICKS");
  });

  test("fetch_multi tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 401 } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("fetch_multi_daily_metrics_time_series", { dailyMetrics: [] });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("fetch_multi_daily_metrics_time_series", { location: "locations/1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("list keywords tool rejects out-of-range page sizes", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("list_search_keyword_impressions_monthly", {
      parent: "locations/1",
      pageSize: 500,
    });
    expect(result.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
