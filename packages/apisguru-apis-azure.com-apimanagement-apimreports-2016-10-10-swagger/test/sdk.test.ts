import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  REPORT_AGGREGATIONS,
  SDK_ENDPOINTS,
  createClient,
  isReportAggregation,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, summarizeReport } from "../src/mcp";
import {
  AGGREGATION,
  API_VERSION,
  REPORT_COLLECTION,
  REPORT_PARAMS,
  REPORT_RECORD,
  REPORTS_PATH,
  REPORTS_TEMPLATE,
  SECOND_PAGE,
  SERVICE_PARAMS,
  SERVICE_PATH,
} from "./fixtures";

interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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
  test("covers the single OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([`GET ${REPORTS_TEMPLATE}`]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Reports_ListByService");
  });

  test("exposes every ReportsAggregation value", () => {
    expect(REPORT_AGGREGATIONS).toEqual([
      "byApi",
      "byGeo",
      "byOperation",
      "byProduct",
      "bySubscription",
      "byTime",
      "byUser",
    ]);
    for (const aggregation of REPORT_AGGREGATIONS) {
      expect(isReportAggregation(aggregation)).toBe(true);
    }
    expect(isReportAggregation("byNothing")).toBe(false);
  });
});

describe("OrchidClient.reportsListByService", () => {
  test("sends the documented path, paging query, api-version and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(REPORT_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.reportsListByService(REPORT_PARAMS, {
      top: 10,
      skip: 5,
      filter: "name eq 'Echo API'",
      interval: "PT15M",
    });

    expect(result).toEqual(REPORT_COLLECTION);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe(REPORTS_PATH);
    expect(call?.url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(call?.url.searchParams.get("$top")).toBe("10");
    expect(call?.url.searchParams.get("$skip")).toBe("5");
    expect(call?.url.searchParams.get("$filter")).toBe("name eq 'Echo API'");
    expect(call?.url.searchParams.get("interval")).toBe("PT15M");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("omits undefined optional query parameters and accepts an apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.reportsListByService(REPORT_PARAMS, {}, { apiVersion: "2019-01-01" });
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(calls[0]?.url.searchParams.has("$top")).toBe(false);
    expect(calls[0]?.url.searchParams.has("$skip")).toBe(false);
    expect(calls[0]?.url.searchParams.has("$filter")).toBe(false);
    expect(calls[0]?.url.searchParams.has("interval")).toBe(false);
  });

  test("resolves a lazy access token once per call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.reportsListByService(REPORT_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("rejects invalid aggregations and out-of-range paging values", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.reportsListByService({ ...SERVICE_PARAMS, aggregation: "byNothing" as typeof AGGREGATION })
    ).rejects.toThrow("Unsupported aggregation");
    await expect(client.reportsListByService(REPORT_PARAMS, { top: 0 })).rejects.toThrow("$top must be >= 1");
    await expect(client.reportsListByService(REPORT_PARAMS, { skip: -1 })).rejects.toThrow("$skip must be >= 0");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(REPORT_COLLECTION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.reportsListByService(REPORT_PARAMS)).resolves.toEqual(REPORT_COLLECTION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.reportsListByService(REPORT_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.reportsListByService(REPORT_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.reportsListByService(REPORT_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via a caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.reportsListByService(REPORT_PARAMS, {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("OrchidClient paging and URL safety", () => {
  test("reportsListByServiceAll follows nextLink across pages", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => (call === 1 ? json(REPORT_COLLECTION) : json(SECOND_PAGE)));
    const client = new OrchidClient({ fetch });
    const records = await client.reportsListByServiceAll(REPORT_PARAMS, {}, {}, 5);
    expect(records).toHaveLength(2);
    expect(records[0]).toEqual(REPORT_RECORD);
    expect(calls).toHaveLength(2);
    expect(calls[1]?.url.pathname).toBe("/next-page");
  });

  test("resolveNextLink blocks cross-origin and non-http links", () => {
    const client = new OrchidClient();
    expect(client.resolveNextLink("/next-page").origin).toBe("https://management.azure.com");
    expect(() => client.resolveNextLink("https://evil.example.test/steal")).toThrow("nextLink origin mismatch");
    expect(() => client.resolveNextLink("file:///etc/passwd")).toThrow("Unsupported protocol");
  });

  test("buildUrl blocks path traversal, missing parameters and non-http bases", () => {
    expect(() =>
      new OrchidClient().buildUrl(REPORTS_TEMPLATE, {
        ...SERVICE_PARAMS,
        aggregation: "../../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => new OrchidClient().buildUrl(REPORTS_TEMPLATE, SERVICE_PARAMS)).toThrow(
      "Missing required path parameter"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(SERVICE_PATH)).toThrow(
      "Unsupported protocol"
    );
    const url = new OrchidClient().buildUrl(REPORTS_TEMPLATE, REPORT_PARAMS, { $top: 1 });
    expect(url.pathname).toBe(REPORTS_PATH);
    expect(url.searchParams.get("$top")).toBe("1");
  });

  test("sanitizes CRLF sequences in configured headers", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.reportsListByService(REPORT_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes tools bound to the OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.length).toBeGreaterThanOrEqual(1);
    for (const tool of MCP_TOOLS) {
      expect(`${tool.method} ${tool.path}`).toBe(`GET ${REPORTS_TEMPLATE}`);
      expect(tool.operationId).toBe("Reports_ListByService");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("reports_list_by_service executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(REPORT_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "reports_list_by_service");
    if (!tool) {
      throw new Error("reports_list_by_service tool missing");
    }
    const result = await tool.handler({ ...REPORT_PARAMS, top: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(REPORT_COLLECTION));
    expect(calls[0]?.url.searchParams.get("$top")).toBe("3");
  });

  test("validates input and reports HTTP failures as error results", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("reports_list_by_service", { ...REPORT_PARAMS, serviceName: "1invalid" });
    expect(invalid.isError).toBe(true);
    const badAggregation = await server.callTool("reports_list_by_service", {
      ...REPORT_PARAMS,
      aggregation: "byNothing",
    });
    expect(badAggregation.isError).toBe(true);
    const failure = await server.callTool("reports_list_by_service", REPORT_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("reports_summary aggregates record counters", async () => {
    const { fetch } = mockFetch(() => json(REPORT_COLLECTION));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("reports_summary", REPORT_PARAMS);
    expect(result.isError).toBeUndefined();
    const summary = summarizeReport(REPORT_COLLECTION);
    expect(summary).toEqual({
      records: 1,
      hasNextLink: true,
      count: 1,
      callCountTotal: 100,
      callCountSuccess: 93,
      callCountFailed: 2,
      callCountBlocked: 1,
      bandwidth: 2048,
    });
    expect(result.content[0]?.text).toBe(JSON.stringify(summary));
  });

  test("reports_check_next_link validates paging URLs without HTTP", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("reports_check_next_link", { nextLink: "/page-2" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toContain('"origin":"https://management.azure.com"');
    const blocked = await server.callTool("reports_check_next_link", {
      nextLink: "https://evil.example.test/steal",
    });
    expect(blocked.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools return an error result and listTools enumerates every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.name).toContain("apimreports");
    expect(server.version).toBe("0.0.1");
  });
});
