import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  encodePathValue,
  type AggregationPeriod,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

const METRIC_SET = "apps/com.example.app/stuckBackgroundWakelockRateMetricSet";
const DAILY: AggregationPeriod = "DAILY";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1beta1/apps:search",
      "GET /v1beta1/{name}",
      "GET /v1beta1/{name}:fetchReleaseFilterOptions",
      "POST /v1beta1/{name}:query",
      "GET /v1beta1/{parent}/anomalies",
      "GET /v1beta1/{parent}/errorIssues:search",
      "GET /v1beta1/{parent}/errorReports:search",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("searchApps hits the apps:search path with pagination params", async () => {
    const payload = { apps: [{ name: "apps/com.example.app", displayName: "Example" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.searchApps({ pageSize: 25, pageToken: "tok" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://playdeveloperreporting.googleapis.com");
    expect(url.pathname).toBe("/v1beta1/apps:search");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getMetricSet interpolates the resource name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: METRIC_SET }));
    const client = createClient({ fetch });
    const result = await client.getMetricSet(METRIC_SET);
    expect(result.name).toBe(METRIC_SET);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1beta1/${METRIC_SET}`);
  });

  test("fetchReleaseFilterOptions keeps the custom verb suffix", async () => {
    const { fetch, calls } = mockFetch(() => json({ tracks: [] }));
    const client = new OrchidClient({ fetch });
    const result = await client.fetchReleaseFilterOptions("apps/com.example.app");
    expect(result.tracks).toEqual([]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/apps/com.example.app:fetchReleaseFilterOptions");
  });

  test("queryMetricSet POSTs a JSON body and forwards the API key", async () => {
    const responseBody = { rows: [{ aggregationPeriod: DAILY }] };
    const { fetch, calls } = mockFetch(() => json(responseBody));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const result = await client.queryMetricSet(METRIC_SET, {
      metrics: ["stuckBgWakelockRate"],
      timelineSpec: { aggregationPeriod: DAILY },
    });
    expect(result).toEqual(responseBody);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      metrics: ["stuckBgWakelockRate"],
      timelineSpec: { aggregationPeriod: DAILY },
    });
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe(`/v1beta1/${METRIC_SET}:query`);
    expect(url.searchParams.get("key")).toBe("client-key");
  });

  test("listAnomalies forwards filter and pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ anomalies: [], nextPageToken: "n" }));
    const client = new OrchidClient({ fetch });
    const result = await client.listAnomalies("apps/com.example.app", {
      filter: "activeBetween(UNBOUNDED, UNBOUNDED)",
      pageSize: 10,
    });
    expect(result.nextPageToken).toBe("n");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/apps/com.example.app/anomalies");
    expect(url.searchParams.get("filter")).toBe("activeBetween(UNBOUNDED, UNBOUNDED)");
    expect(url.searchParams.get("pageSize")).toBe("10");
  });

  test("searchErrorIssues and searchErrorReports pass interval fields", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("errorIssues:search")
        ? json({ errorIssues: [{ name: "apps/a/issues/1" }] })
        : json({ errorReports: [{ name: "apps/a/reports/1" }] })
    );
    const client = new OrchidClient({ fetch });
    const issues = await client.searchErrorIssues("apps/com.example.app", {
      "interval.startTime.year": 2024,
      orderBy: "distinctUsers desc",
    });
    const reports = await client.searchErrorReports("apps/com.example.app", {
      "interval.endTime.year": 2024,
    });
    expect(issues.errorIssues).toHaveLength(1);
    expect(reports.errorReports).toHaveLength(1);
    const issueUrl = new URL(calls[0]?.url ?? "");
    expect(issueUrl.pathname).toBe("/v1beta1/apps/com.example.app/errorIssues:search");
    expect(issueUrl.searchParams.get("interval.startTime.year")).toBe("2024");
    expect(issueUrl.searchParams.get("orderBy")).toBe("distinctUsers desc");
    const reportUrl = new URL(calls[1]?.url ?? "");
    expect(reportUrl.pathname).toBe("/v1beta1/apps/com.example.app/errorReports:search");
    expect(reportUrl.searchParams.get("interval.endTime.year")).toBe("2024");
  });

  test("sends a bearer Authorization header when an access token is configured", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "secret-token" });
    await client.searchApps();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ apps: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.searchApps()).resolves.toEqual({ apps: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.searchApps().catch((err: unknown) => err);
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
    await expect(client.searchApps()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.searchApps()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.searchApps({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and path traversal", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta1/apps:search")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.buildUrl("/v1beta1/{name}", { name: "../../etc/passwd" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => safe.buildUrl("/v1beta1/{name}", {})).toThrow("Missing required path parameter");
    expect(() => encodePathValue("apps/a\r\nb")).toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("apps_search handler executes the SDK call", async () => {
    const payload = { apps: [{ name: "apps/com.example.app" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "apps_search");
    if (!tool) {
      throw new Error("apps_search tool missing");
    }
    const result = await tool.handler({ pageSize: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("metric_set_query validates input and posts the body", async () => {
    const payload = { rows: [] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("metric_set_query", { name: "" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("metric_set_query", {
      name: METRIC_SET,
      body: { metrics: ["stuckBgWakelockRate"] },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(payload));
    expect(calls[0]?.method).toBe("POST");
  });

  test("HTTP failures are reported as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("error_issues_search", { parent: "apps/com.example.app" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
