import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PlayDeveloperReportingClient,
  SDK_ENDPOINTS,
  createClient,
  type QueryMetricSetRequest,
} from "../src/client.js";
import {
  MCP_TOOLS,
  SearchAppsInput,
  SearchErrorIssuesInput,
  createFetchReleaseFilterOptionsTool,
  createListAnomaliesTool,
  createQueryMetricSetTool,
  createSearchAppsTool,
  createSearchErrorIssuesTool,
  createSearchErrorReportsTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  authorization: string | null;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      authorization: headers.get("Authorization"),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const APP_PARENT = "apps/com.example.app";

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 7 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(7);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(keys).toEqual(
      [
        "GET /v1alpha1/apps:search",
        "GET /v1alpha1/{name}",
        "GET /v1alpha1/{name}:fetchReleaseFilterOptions",
        "POST /v1alpha1/{name}:query",
        "GET /v1alpha1/{parent}/anomalies",
        "GET /v1alpha1/{parent}/errorIssues:search",
        "GET /v1alpha1/{parent}/errorReports:search",
      ].sort()
    );
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS exposes a schema and handler for every endpoint", () => {
    expect(MCP_TOOLS.length).toBe(7);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method.length).toBeGreaterThan(0);
      expect(tool.path.startsWith("/v1alpha1/")).toBe(true);
    }
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
  });
});

describe("PlayDeveloperReportingClient", () => {
  test("searchApps sends pagination query parameters", async () => {
    const mock = makeFetch([jsonResponse({ apps: [{ name: APP_PARENT, packageName: "com.example.app" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.searchApps({ pageSize: 25, pageToken: "next-token", prettyPrint: true });

    expect(result.apps?.[0]?.packageName).toBe("com.example.app");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://playdeveloperreporting.googleapis.com");
    expect(url.pathname).toBe("/v1alpha1/apps:search");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("next-token");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(mock.calls[0]?.method).toBe("GET");
  });

  test("getMetricSet interpolates the resource name path parameter", async () => {
    const mock = makeFetch([jsonResponse({ name: `${APP_PARENT}/stuckBackgroundWakelockRateMetricSet` })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getMetricSet({ name: `${APP_PARENT}/stuckBackgroundWakelockRateMetricSet` });

    expect(result.name).toContain("stuckBackgroundWakelockRateMetricSet");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha1/apps/com.example.app/stuckBackgroundWakelockRateMetricSet");
  });

  test("queryMetricSet posts a JSON body to the query endpoint", async () => {
    const mock = makeFetch([jsonResponse({ rows: [{ aggregationPeriod: "DAILY" }], nextPageToken: "p2" })]);
    const client = createClient({ fetch: mock.fetch });
    const body: QueryMetricSetRequest = {
      dimensions: ["apiLevel"],
      metrics: ["stuckBgWakelockRate"],
      pageSize: 10,
      timelineSpec: { aggregationPeriod: "DAILY" },
    };
    const result = await client.queryMetricSet({ name: `${APP_PARENT}/stuckBackgroundWakelockRateMetricSet`, body });

    expect(result.nextPageToken).toBe("p2");
    expect(result.rows?.[0]?.aggregationPeriod).toBe("DAILY");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe(
      "/v1alpha1/apps/com.example.app/stuckBackgroundWakelockRateMetricSet:query"
    );
    expect(JSON.parse(call?.body ?? "{}")).toEqual(body);
  });

  test("searchErrorIssues maps the nested interval into dotted query parameters", async () => {
    const mock = makeFetch([jsonResponse({ errorIssues: [{ name: `${APP_PARENT}/issue-1`, type: "CRASH" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.searchErrorIssues({
      parent: APP_PARENT,
      filter: "errorIssueType = CRASH",
      orderBy: "errorReportCount desc",
      pageSize: 5,
      interval: {
        startTime: { year: 2024, month: 1, day: 2, timeZone: { id: "America/Los_Angeles" } },
        endTime: { year: 2024, month: 1, day: 3 },
      },
    });

    expect(result.errorIssues?.[0]?.type).toBe("CRASH");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha1/apps/com.example.app/errorIssues:search");
    expect(url.searchParams.get("filter")).toBe("errorIssueType = CRASH");
    expect(url.searchParams.get("orderBy")).toBe("errorReportCount desc");
    expect(url.searchParams.get("interval.startTime.year")).toBe("2024");
    expect(url.searchParams.get("interval.startTime.day")).toBe("2");
    expect(url.searchParams.get("interval.startTime.timeZone.id")).toBe("America/Los_Angeles");
    expect(url.searchParams.get("interval.endTime.month")).toBe("1");
  });

  test("sends a bearer token header when an access token is configured", async () => {
    const mock = makeFetch([jsonResponse({ anomalies: [] })]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-value" });
    await client.listAnomalies({ parent: APP_PARENT });

    expect(mock.calls[0]?.authorization).toBe("Bearer token-value");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ anomalies: [{ name: `${APP_PARENT}/anomalies/1` }] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listAnomalies({ parent: APP_PARENT });

    expect(result.anomalies?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ tracks: [{ displayName: "production" }] }),
    ]);
    const client = new PlayDeveloperReportingClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.fetchReleaseFilterOptions({ name: APP_PARENT });

    expect(result.tracks?.[0]?.displayName).toBe("production");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: 404 } }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getMetricSet({ name: `${APP_PARENT}/missing` })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.searchErrorReports({ parent: APP_PARENT })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects path parameters containing traversal segments", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getMetricSet({ name: "apps/../../etc/passwd" })).rejects.toThrow(
      "Invalid path parameter segment"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects header values containing CRLF sequences", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "value\r\nInjected: 1" } });

    await expect(client.listAnomalies({ parent: APP_PARENT })).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("apps_search handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ apps: [{ name: APP_PARENT }] })]);
    const tool = createSearchAppsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ pageSize: 10 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.apps?.[0]?.name).toBe(APP_PARENT);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("10");
  });

  test("anomalies_list handler forwards filters", async () => {
    const mock = makeFetch([jsonResponse({ anomalies: [] })]);
    const tool = createListAnomaliesTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ parent: APP_PARENT, filter: "activeBetween(UNBOUNDED, UNBOUNDED)" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha1/apps/com.example.app/anomalies");
    expect(url.searchParams.get("filter")).toBe("activeBetween(UNBOUNDED, UNBOUNDED)");
  });

  test("query tool handler defaults the request body to an empty object", async () => {
    const mock = makeFetch([jsonResponse({ rows: [] })]);
    const tool = createQueryMetricSetTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ name: `${APP_PARENT}/stuckBackgroundWakelockRateMetricSet` });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.body).toBe("{}");
  });

  test("release filter options handler hits the fetchReleaseFilterOptions path", async () => {
    const mock = makeFetch([jsonResponse({ tracks: [] })]);
    const tool = createFetchReleaseFilterOptionsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ name: APP_PARENT });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v1alpha1/apps/com.example.app:fetchReleaseFilterOptions");
  });

  test("error search handlers target their own endpoints", async () => {
    const mock = makeFetch([jsonResponse({ errorIssues: [] }), jsonResponse({ errorReports: [] })]);
    const issuesTool = createSearchErrorIssuesTool({ fetch: mock.fetch });
    const reportsTool = createSearchErrorReportsTool({ fetch: mock.fetch });

    const issuesParsed = issuesTool.inputSchema.safeParse({ parent: APP_PARENT });
    const reportsParsed = reportsTool.inputSchema.safeParse({ parent: APP_PARENT });
    expect(issuesParsed.success).toBe(true);
    expect(reportsParsed.success).toBe(true);
    if (!issuesParsed.success || !reportsParsed.success) return;

    await issuesTool.handler(issuesParsed.data);
    await reportsTool.handler(reportsParsed.data);

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v1alpha1/apps/com.example.app/errorIssues:search");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe("/v1alpha1/apps/com.example.app/errorReports:search");
  });

  test("schemas reject unknown properties and empty resource names", () => {
    expect(SearchAppsInput.safeParse({ unexpected: true }).success).toBe(false);
    expect(SearchErrorIssuesInput.safeParse({ parent: "" }).success).toBe(false);
    expect(SearchErrorIssuesInput.safeParse({ parent: APP_PARENT, pageSize: -1 }).success).toBe(false);
  });

  test("findTool resolves tools by name", () => {
    expect(findTool("vitals_error_reports_search")?.path).toBe("/v1alpha1/{parent}/errorReports:search");
    expect(findTool("does_not_exist")).toBeUndefined();
  });
});
