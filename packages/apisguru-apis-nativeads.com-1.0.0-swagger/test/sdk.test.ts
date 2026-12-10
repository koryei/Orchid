import { describe, expect, test } from "bun:test";
import { ApiError, NativeAdsClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  LoginInput,
  MCP_TOOLS,
  ReportInput,
  createDailyReportTool,
  createLoginTool,
  createWidgetReportTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  contentType: string | null;
}

const AUTH = { success: true, token: "token-abc" };

const DAILY = {
  success: true,
  total_count: 2,
  items: [
    {
      date: "2024-05-01",
      impressions: "1200",
      clicks: "24",
      ctr: "2.0",
      cpc: "0.15",
      earnings: "3.60",
      net_ecpm: "3.00",
      rpm: "3.10",
    },
    {
      date: "2024-05-02",
      impressions: "800",
      clicks: "8",
      ctr: "1.0",
      cpc: "0.20",
      earnings: "1.60",
      net_ecpm: "2.00",
      rpm: "2.05",
    },
  ],
  totals: {
    total_impressions: "2000",
    total_clicks: "32",
    total_ctr: "1.6",
    total_cpc: "0.16",
    total_earnings: "5.20",
    total_net_ecpm: "2.60",
    total_rpm: "2.65",
  },
};

const WEBSITE = {
  success: true,
  total_count: 1,
  items: [
    {
      date: "2024-05-01",
      impressions: "500",
      clicks: "5",
      ctr: "1.0",
      cpc: "0.10",
      earnings: "0.50",
      net_ecpm: "1.00",
      rpm: "1.05",
    },
  ],
  totals: { total_impressions: "500", total_clicks: "5" },
};

const WIDGET = {
  success: true,
  total_count: 1,
  items: [
    {
      campaign: "Sidebar native",
      campaign_id: "w-42",
      impressions: "300",
      clicks: "3",
      ctr: "1.0",
      cpc: "0.12",
      earnings: "0.36",
      net_ecpm: "1.20",
      rpm: "1.25",
    },
  ],
  totals: { total_impressions: "300", total_clicks: "3" },
};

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
      contentType: headers.get("Content-Type"),
    });
    return queue.shift() ?? jsonResponse({ success: false, errors: ["unexpected call"] }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const REPORT = { token: "token-abc", startDate: "2024-05-01", endDate: "2024-05-31", limit: 100, page: 1 };

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all four OpenAPI operations", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual([
      "GET /publisher/reports/daily",
      "GET /publisher/reports/website",
      "GET /publisher/reports/widget",
      "POST /auth/default/login",
    ]);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS exposes a schema and handler for every endpoint", () => {
    expect(MCP_TOOLS.length).toBe(4);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("login")?.path).toBe("/auth/default/login");
    expect(findTool("get_daily_report")?.method).toBe("GET");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("NativeAdsClient", () => {
  test("posts urlencoded credentials to the login endpoint", async () => {
    const mock = makeFetch([jsonResponse(AUTH)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.login({ username: "pub-user", password: "pub-pass" });

    expect(result.token).toBe("token-abc");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.contentType).toBe("application/x-www-form-urlencoded");
    expect(call?.body).toBe("username=pub-user&password=pub-pass");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.nativeads.com");
    expect(url.pathname).toBe("/auth/default/login");
  });

  test("sends every required query parameter for the daily report", async () => {
    const mock = makeFetch([jsonResponse(DAILY)]);
    const client = new NativeAdsClient({ fetch: mock.fetch });
    const result = await client.getDailyReport(REPORT);

    expect(result.total_count).toBe(2);
    expect(result.items?.length).toBe(2);
    expect(result.totals?.total_earnings).toBe("5.20");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/publisher/reports/daily");
    expect(url.searchParams.get("token")).toBe("token-abc");
    expect(url.searchParams.get("startDate")).toBe("2024-05-01");
    expect(url.searchParams.get("endDate")).toBe("2024-05-31");
    expect(url.searchParams.get("limit")).toBe("100");
    expect(url.searchParams.get("page")).toBe("1");
  });

  test("fetches the website and widget reports with a custom base URL", async () => {
    const mock = makeFetch([jsonResponse(WEBSITE), jsonResponse(WIDGET)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://mirror.test" });

    const website = await client.getWebsiteReport(REPORT);
    const widget = await client.getWidgetReport({ ...REPORT, limit: 25, page: 3 });

    expect(website.items?.[0]?.impressions).toBe("500");
    expect(widget.items?.[0]?.campaign_id).toBe("w-42");
    expect(mock.calls[0]?.url).toStartWith("https://mirror.test/publisher/reports/website?");
    const widgetUrl = new URL(mock.calls[1]?.url ?? "");
    expect(widgetUrl.searchParams.get("limit")).toBe("25");
    expect(widgetUrl.searchParams.get("page")).toBe("3");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ success: false }, 429, { "Retry-After": "0" }), jsonResponse(DAILY)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getDailyReport(REPORT);

    expect(result.success).toBe(true);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ success: false }, 503),
      jsonResponse({ success: false }, 503),
      jsonResponse(AUTH),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.login({ username: "u", password: "p" });

    expect(result.token).toBe("token-abc");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ success: false, errors: ["invalid token"] }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getWebsiteReport(REPORT)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a successful response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getWidgetReport(REPORT)).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects invalid query parameters before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(DAILY)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getDailyReport({ ...REPORT, startDate: "05/01/2024" })).rejects.toThrow("YYYY-MM-DD");
    await expect(client.getDailyReport({ ...REPORT, limit: 0 })).rejects.toThrow("positive integer");
    await expect(client.getDailyReport({ ...REPORT, token: "" })).rejects.toThrow("token is required");
    expect(mock.calls.length).toBe(0);
  });

  test("blocks CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(DAILY)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "ok\r\nX-Evil: 1" } });

    await expect(client.getDailyReport(REPORT)).rejects.toThrow("CRLF");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("login tool validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(AUTH)]);
    const tool = createLoginTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ username: "u", password: "p" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.success).toBe(true);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("daily report tool forwards query parameters", async () => {
    const mock = makeFetch([jsonResponse(DAILY)]);
    const tool = createDailyReportTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse(REPORT);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.items?.[0]?.date).toBe("2024-05-01");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("endDate")).toBe("2024-05-31");
  });

  test("widget report tool surfaces API errors", async () => {
    const mock = makeFetch([jsonResponse({ success: false, errors: ["expired"] }, 401)]);
    const tool = createWidgetReportTool({ fetch: mock.fetch });

    await expect(tool.handler(REPORT)).rejects.toBeInstanceOf(ApiError);
  });

  test("schemas reject empty strings and unknown properties", () => {
    expect(LoginInput.safeParse({ username: "", password: "p" }).success).toBe(false);
    expect(LoginInput.safeParse({ username: "u", password: "p", extra: true }).success).toBe(false);
    expect(ReportInput.safeParse({ ...REPORT, startDate: "2024/05/01" }).success).toBe(false);
    expect(ReportInput.safeParse({ ...REPORT, page: 0 }).success).toBe(false);
    expect(ReportInput.safeParse(REPORT).success).toBe(true);
  });
});
