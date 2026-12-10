import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ReportCollection,
  type RequestReportCollection,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SERVICE =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1";
const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const REPORT_PATH = (name: string): string => `${SERVICE_TEMPLATE}/reports/${name}`;

const FILTER = "timestamp ge datetime'2017-06-01T00:00:00' and timestamp le datetime'2017-06-04T00:00:00'";

const SAMPLE_COLLECTION: ReportCollection = {
  count: 2,
  nextLink: "",
  value: [
    {
      apiId: "/apis/5600b59475ff190048040001",
      apiTimeAvg: 0,
      bandwidth: 0,
      callCountTotal: 0,
      name: "Echo API",
    },
    {
      apiId: "/apis/57a03a13e4bbd5119c8b19e9",
      apiTimeAvg: 1015.76,
      bandwidth: 11019,
      callCountTotal: 14,
      name: "httpbin",
    },
  ],
};

const SAMPLE_REQUEST_COLLECTION: RequestReportCollection = {
  count: 1,
  value: [
    {
      apiId: "/apis/5931a75ae4bbd512a88c680b",
      apiRegion: "East Asia",
      apiTime: 221.1544,
      cache: "none",
      ipAddress: "207.xx.155.xx",
      method: "GET",
      requestId: "63e7119c-26aa-433c-96d7-f6f3267ff52f",
      responseCode: 404,
      responseSize: 405,
      url: "https://apimService1.azure-api.net/echo/resource?param1=sample",
      userId: "/users/1",
    },
  ],
};

const SCOPE = { resourceGroupName: "rg1", serviceName: "apimService1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${REPORT_PATH("byApi")}`,
      `GET ${REPORT_PATH("byGeo")}`,
      `GET ${REPORT_PATH("byOperation")}`,
      `GET ${REPORT_PATH("byProduct")}`,
      `GET ${REPORT_PATH("byRequest")}`,
      `GET ${REPORT_PATH("bySubscription")}`,
      `GET ${REPORT_PATH("byTime")}`,
      `GET ${REPORT_PATH("byUser")}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "Reports_ListByApi",
      "Reports_ListByGeo",
      "Reports_ListByOperation",
      "Reports_ListByProduct",
      "Reports_ListByRequest",
      "Reports_ListBySubscription",
      "Reports_ListByTime",
      "Reports_ListByUser",
    ]);
  });
});

describe("OrchidClient", () => {
  test("reportsListByApi decodes the collection and sends auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_COLLECTION));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token-abc" });
    const result = await client.reportsListByApi({ ...SCOPE, filter: FILTER });
    expect(result).toEqual(SAMPLE_COLLECTION);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE}/reports/byApi`);
    expect(url.searchParams.get("$filter")).toBe(FILTER);
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("reportsListByGeo forwards paging and an optional filter", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_COLLECTION));
    const client = createClient({ fetch, subscriptionId: "subid" });
    const result = await client.reportsListByGeo({ ...SCOPE, filter: FILTER, top: 10, skip: 5 });
    expect(result).toEqual(SAMPLE_COLLECTION);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE}/reports/byGeo`);
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("$filter")).toBe(FILTER);
  });

  test("reportsListByOperation and reportsListByProduct hit their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_COLLECTION));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.reportsListByOperation({ ...SCOPE, filter: FILTER });
    await client.reportsListByProduct({ ...SCOPE, filter: FILTER });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${SERVICE}/reports/byOperation`,
      `${SERVICE}/reports/byProduct`,
    ]);
  });

  test("reportsListByRequest decodes request report records", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_REQUEST_COLLECTION));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.reportsListByRequest({ ...SCOPE, filter: FILTER });
    expect(result).toEqual(SAMPLE_REQUEST_COLLECTION);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE}/reports/byRequest`);
  });

  test("reportsListBySubscription and reportsListByUser work without a filter", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_COLLECTION));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.reportsListBySubscription(SCOPE);
    await client.reportsListByUser({ ...SCOPE, filter: FILTER });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe(`${SERVICE}/reports/bySubscription`);
    expect(first.searchParams.has("$filter")).toBe(false);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${SERVICE}/reports/byUser`);
  });

  test("reportsListByTime sends the ISO 8601 interval", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_COLLECTION));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.reportsListByTime({ ...SCOPE, interval: "PT15M" });
    expect(result).toEqual(SAMPLE_COLLECTION);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE}/reports/byTime`);
    expect(url.searchParams.get("interval")).toBe("PT15M");
  });

  test("encodes path segments and honours a per-call apiVersion", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_COLLECTION));
    const client = createClient({ fetch, subscriptionId: "sub/1" });
    await client.reportsListByApi({
      resourceGroupName: "rg one",
      serviceName: "svc",
      filter: FILTER,
      apiVersion: "2019-01-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/subscriptions/sub%2F1/resourceGroups/rg%20one/");
    expect(url.pathname.endsWith("/reports/byApi")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.reportsListByUser({ ...SCOPE, filter: FILTER })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE_COLLECTION)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    const result = await client.reportsListByApi({ ...SCOPE, filter: FILTER });
    expect(result).toEqual(SAMPLE_COLLECTION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .reportsListByTime({ ...SCOPE, interval: "PT15M" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(client.reportsListByProduct({ ...SCOPE, filter: FILTER })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects unsupported protocols, foreign origins and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: "subid" });
    expect(() => client.buildUrl("/reports/byApi")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json(SAMPLE_COLLECTION));
    const injected = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      headers: { "X-Test": "value\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(injected.reportsListByApi({ ...SCOPE, filter: FILTER })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${REPORT_PATH("byApi")}`,
      `GET ${REPORT_PATH("byGeo")}`,
      `GET ${REPORT_PATH("byOperation")}`,
      `GET ${REPORT_PATH("byProduct")}`,
      `GET ${REPORT_PATH("byRequest")}`,
      `GET ${REPORT_PATH("bySubscription")}`,
      `GET ${REPORT_PATH("byTime")}`,
      `GET ${REPORT_PATH("byUser")}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("reports_list_by_api handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "reports_list_by_api");
    if (!tool) {
      throw new Error("reports_list_by_api tool missing");
    }
    const result = await tool.handler({ ...SCOPE, filter: FILTER });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_COLLECTION);
    expect(calls).toHaveLength(1);
  });

  test("reports_list_by_request handler runs through the server", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_REQUEST_COLLECTION));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const result = await server.callTool("reports_list_by_request", { ...SCOPE, filter: FILTER });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_REQUEST_COLLECTION);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE}/reports/byRequest`);
  });

  test("reports_list_by_time handler requires an interval", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_COLLECTION));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const missing = await server.callTool("reports_list_by_time", SCOPE);
    expect(missing.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("reports_list_by_time", { ...SCOPE, interval: "PT15M" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("interval")).toBe("PT15M");
  });

  test("remaining handlers reach their own endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_COLLECTION));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    await server.callTool("reports_list_by_geo", SCOPE);
    await server.callTool("reports_list_by_operation", { ...SCOPE, filter: FILTER });
    await server.callTool("reports_list_by_product", { ...SCOPE, filter: FILTER });
    await server.callTool("reports_list_by_subscription", SCOPE);
    await server.callTool("reports_list_by_user", { ...SCOPE, filter: FILTER });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${SERVICE}/reports/byGeo`,
      `${SERVICE}/reports/byOperation`,
      `${SERVICE}/reports/byProduct`,
      `${SERVICE}/reports/bySubscription`,
      `${SERVICE}/reports/byUser`,
    ]);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("reports_list_by_api", SCOPE);
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("reports_list_by_api", { ...SCOPE, filter: FILTER });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
