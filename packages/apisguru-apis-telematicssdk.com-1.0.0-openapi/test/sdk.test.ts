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
      "GET /mobilesdk/stage/track/get_track/v1",
      "GET /statistics/v1/Scorings/consolidated",
      "GET /statistics/v1/Scorings/consolidated/daily",
      "GET /statistics/v1/Scorings/individual/",
      "GET /statistics/v1/Scorings/individual/daily",
      "GET /statistics/v1/Statistics/consolidated",
      "GET /statistics/v1/Statistics/consolidated/daily",
      "GET /statistics/v1/Statistics/individual/",
      "GET /statistics/v1/Statistics/individual/daily/",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.method === "GET")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("tripsTripDetails forwards trackToken and decodes the track envelope", async () => {
    const payload = { Result: { Code: 200, Track: { Distance: 2.215, EcoScore: 91, Points: [] } } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.tripsTripDetails({ trackToken: "tok-1" });
    expect(result.Result?.Track?.EcoScore).toBe(91);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.telematicssdk.com");
    expect(url.pathname).toBe("/mobilesdk/stage/track/get_track/v1");
    expect(url.searchParams.get("trackToken")).toBe("tok-1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends InstanceId and Bearer credentials as headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ Result: {}, Status: 200 }));
    const client = createClient({ fetch, accessToken: "jwt-value", instanceId: "inst-42" });
    await client.userStatisticsAccumulatedValue({ startDate: "2021-01-01", endDate: "2021-01-30" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer jwt-value");
    expect(calls[0]?.headers.get("InstanceId")).toBe("inst-42");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/statistics/v1/Statistics/individual/");
    expect(url.searchParams.get("startDate")).toBe("2021-01-01");
    expect(url.searchParams.get("endDate")).toBe("2021-01-30");
  });

  test("consolidated endpoints forward every documented query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ Result: [], Status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.scoringsConsolidatedDaily({
      DeviceToken: "dev-1",
      StartDate: "2021-01-17T01:04:22.840Z",
      EndDate: "2021-01-18T01:04:22.840Z",
      Tag: "tag-a",
      InstanceId: "inst-1",
      AppId: "app-1",
      CompanyId: "comp-1",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/statistics/v1/Scorings/consolidated/daily");
    expect(url.searchParams.get("DeviceToken")).toBe("dev-1");
    expect(url.searchParams.get("StartDate")).toBe("2021-01-17T01:04:22.840Z");
    expect(url.searchParams.get("EndDate")).toBe("2021-01-18T01:04:22.840Z");
    expect(url.searchParams.get("Tag")).toBe("tag-a");
    expect(url.searchParams.get("InstanceId")).toBe("inst-1");
    expect(url.searchParams.get("AppId")).toBe("app-1");
    expect(url.searchParams.get("CompanyId")).toBe("comp-1");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Result: {}, Status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.scoringsConsolidated({ DeviceToken: "", Tag: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("honours a custom baseUrl while keeping the same origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ Result: [], Status: 200 }));
    const client = new OrchidClient({ fetch, baseUrl: "https://mobilesdk.telematicssdk.com/" });
    await client.userSafeScoringDailyValue({ Tag: "x" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://mobilesdk.telematicssdk.com");
    expect(url.pathname).toBe("/statistics/v1/Scorings/individual/daily");
    expect(url.searchParams.get("Tag")).toBe("x");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ Result: {}, Status: 200 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.statisticsConsolidated()).resolves.toEqual({ Result: {}, Status: 200 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ Status: 503, Title: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.statisticsConsolidatedDaily().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ Status: 503, Title: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ Status: 401, Title: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.userStatisticeDailyValue()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("parses JSON success bodies and keeps non-JSON bodies as text", async () => {
    const { fetch } = mockFetch(() => new Response("{\"Result\": {\"Status\": 200}}", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.statisticsConsolidated()).resolves.toEqual({ Result: { Status: 200 } });
    const { fetch: rawFetch } = mockFetch(() => new Response("plain text", { status: 200 }));
    const rawClient = new OrchidClient({ fetch: rawFetch, maxRetries: 0 });
    await expect(rawClient.statisticsConsolidated()).resolves.toBe("plain text");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.tripsTripDetails({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/statistics/v1/Statistics/consolidated")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.statisticsConsolidated()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("trips_trip_details handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ Result: { Track: { EcoScore: 55 } } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "trips_trip_details");
    if (!tool) {
      throw new Error("trips_trip_details tool missing");
    }
    const result = await tool.handler({ trackToken: "abc" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"Result\":{\"Track\":{\"EcoScore\":55}}}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("trackToken")).toBe("abc");
  });

  test("user_statistics_daily validates input and forwards the date range", async () => {
    const { fetch, calls } = mockFetch(() => json({ Result: [], Status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("user_statistics_daily", { startDate: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("user_statistics_daily", { startDate: "2021-03-30", endDate: "2021-03-30" });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/statistics/v1/Statistics/individual/daily/");
    expect(url.searchParams.get("startDate")).toBe("2021-03-30");
  });

  test("scorings_consolidated handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ Status: 500, Title: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("scorings_consolidated", { CompanyId: "comp-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
