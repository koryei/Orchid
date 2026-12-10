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
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const FILTER =
  "timestamp ge datetime'2017-06-01T00:00:00' and timestamp le datetime'2017-06-04T00:00:00'";

const REPORT_PAGE: ReportCollection = {
  count: 1,
  nextLink: "",
  value: [
    {
      apiId: "/apis/5600b59475ff190048040001",
      name: "Echo API",
      callCountTotal: 14,
      callCountSuccess: 13,
      bandwidth: 11019,
      apiTimeAvg: 1015.76,
      serviceTimeAvg: 957.09,
    },
  ],
};

const REQUEST_PAGE: RequestReportCollection = {
  count: 1,
  value: [
    {
      apiId: "/apis/5931a75ae4bbd512a88c680b",
      method: "GET",
      responseCode: 404,
      requestId: "63e7119c-26aa-433c-96d7-f6f3267ff52f",
      timestamp: "2017-06-03T00:17:00.1649134Z",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /reports/byApi",
      "GET /reports/byGeo",
      "GET /reports/byOperation",
      "GET /reports/byProduct",
      "GET /reports/byRequest",
      "GET /reports/bySubscription",
      "GET /reports/byTime",
      "GET /reports/byUser",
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
  test("listByApi hits /reports/byApi with filter and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(REPORT_PAGE));
    const client = new OrchidClient({ fetch, accessToken: "apim-key" });
    const result = await client.listByApi({ filter: FILTER });
    expect(result.value?.[0]?.name).toBe("Echo API");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe("/reports/byApi");
    expect(url.searchParams.get("$filter")).toBe(FILTER);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("apim-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards paging query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listByGeo({ top: 10, skip: 5 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/reports/byGeo");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("$filter")).toBeNull();
  });

  test("every report operation targets its OpenAPI path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listByApi({ filter: FILTER });
    await client.listByUser({ filter: FILTER });
    await client.listByOperation({ filter: FILTER });
    await client.listByProduct({ filter: FILTER });
    await client.listByGeo();
    await client.listBySubscription();
    await client.listByTime({ interval: "PT15M" });
    await client.listByRequest({ filter: FILTER });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/reports/byApi",
      "/reports/byUser",
      "/reports/byOperation",
      "/reports/byProduct",
      "/reports/byGeo",
      "/reports/bySubscription",
      "/reports/byTime",
      "/reports/byRequest",
    ]);
    expect(calls.every((call) => call.method === "GET")).toBe(true);
  });

  test("byTime forwards the ISO 8601 interval", async () => {
    const { fetch, calls } = mockFetch(() => json(REPORT_PAGE));
    const client = new OrchidClient({ fetch });
    await client.listByTime({ interval: "PT15M", filter: FILTER, top: 2 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/reports/byTime");
    expect(url.searchParams.get("interval")).toBe("PT15M");
    expect(url.searchParams.get("$top")).toBe("2");
  });

  test("byRequest returns request report records", async () => {
    const { fetch } = mockFetch(() => json(REQUEST_PAGE));
    const client = new OrchidClient({ fetch });
    const result = await client.listByRequest({ filter: FILTER });
    expect(result.value?.[0]?.method).toBe("GET");
    expect(result.value?.[0]?.responseCode).toBe(404);
  });

  test("honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(REPORT_PAGE));
    const client = new OrchidClient({ fetch, apiVersion: "2016-10-10" });
    await client.listByUser({ filter: FILTER }, { apiVersion: "2019-12-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-12-01");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : json(REPORT_PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listByApi({ filter: FILTER });
    expect(result).toEqual(REPORT_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listByGeo().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listBySubscription()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listByGeo()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects an empty required $filter", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listByApi({ filter: "   " })).rejects.toThrow("Invalid $filter");
  });

  test("rejects out-of-range paging values", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listByGeo({ top: 0 })).rejects.toThrow("Invalid $top");
    await expect(client.listByGeo({ skip: -1 })).rejects.toThrow("Invalid $skip");
  });

  test("rejects a malformed interval", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listByTime({ interval: "15 minutes" })).rejects.toThrow("Invalid interval");
  });

  test("rejects path traversal in the endpoint path", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/reports/../../secrets")).toThrow("Unsafe path segment");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.listByGeo()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listByGeo({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/reports/byApi")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    expect(MCP_TOOLS).toHaveLength(8);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("requires $filter for the operations that declare it", () => {
    for (const operationId of [
      "Reports_ListByApi",
      "Reports_ListByUser",
      "Reports_ListByOperation",
      "Reports_ListByProduct",
      "Reports_ListByRequest",
    ]) {
      const tool = MCP_TOOLS.find((entry) => entry.operationId === operationId);
      if (!tool) {
        throw new Error(`tool missing: ${operationId}`);
      }
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
      expect(tool.inputSchema.safeParse({ filter: FILTER }).success).toBe(true);
    }
  });

  test("requires the interval for byTime and rejects a malformed one", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Reports_ListByTime");
    if (!tool) {
      throw new Error("byTime tool missing");
    }
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ interval: "PT15M" }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ interval: "fifteen" }).success).toBe(false);
  });

  test("list_by_api handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(REPORT_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "reports_list_by_api");
    if (!tool) {
      throw new Error("list_by_api tool missing");
    }
    const result = await tool.handler({ filter: FILTER, top: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/reports/byApi");
    expect(url.searchParams.get("$top")).toBe("1");
    expect(url.searchParams.get("$filter")).toBe(FILTER);
  });

  test("list_by_request handler returns request records", async () => {
    const { fetch } = mockFetch(() => json(REQUEST_PAGE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("reports_list_by_request", { filter: FILTER });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value[0].method).toBe("GET");
  });

  test("list_by_time handler forwards the interval", async () => {
    const { fetch, calls } = mockFetch(() => json(REPORT_PAGE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("reports_list_by_time", { interval: "PT15M" });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("interval")).toBe("PT15M");
  });

  test("invalid input is rejected before any HTTP call", async () => {
    const { fetch, calls } = mockFetch(() => json(REPORT_PAGE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("reports_list_by_api", { top: 1 });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("reports_list_by_user", { filter: FILTER });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
