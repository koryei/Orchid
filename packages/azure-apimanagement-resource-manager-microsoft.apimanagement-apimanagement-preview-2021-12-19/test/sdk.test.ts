import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_API_VERSION,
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

const baseParams = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
  filter: "timestamp ge datetime'2024-01-01'",
};

const collection = { value: [{ apiId: "/apis/1", callCountTotal: 12 }], count: 1, nextLink: null };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports/byApi",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports/byUser",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports/byOperation",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports/byProduct",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports/byGeo",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports/bySubscription",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports/byTime",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports/byRequest",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("Reports_"))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listReportsByApi builds the ARM path, query params and auth header", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.listReportsByApi({ ...baseParams, top: 10, skip: 5, orderBy: "callCountTotal" });
    expect(result).toEqual(collection);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/reports/byApi"
    );
    expect(url.searchParams.get("$filter")).toBe(baseParams.filter);
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("$orderby")).toBe("callCountTotal");
    expect(url.searchParams.get("api-version")).toBe(DEFAULT_API_VERSION);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("every report method targets its own operation path", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = createClient({ fetch });
    await client.listReportsByUser(baseParams);
    await client.listReportsByOperation(baseParams);
    await client.listReportsByProduct(baseParams);
    await client.listReportsByGeo(baseParams);
    await client.listReportsBySubscription(baseParams);
    await client.listReportsByRequest(baseParams);
    expect(calls.map((c) => new URL(c.url).pathname.split("/").pop())).toEqual([
      "byUser",
      "byOperation",
      "byProduct",
      "byGeo",
      "bySubscription",
      "byRequest",
    ]);
  });

  test("listReportsByTime forwards the required interval", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch });
    await client.listReportsByTime({ ...baseParams, interval: "PT15M" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/reports/byTime")).toBe(true);
    expect(url.searchParams.get("interval")).toBe("PT15M");
    await expect(client.listReportsByTime({ ...baseParams, interval: "" })).rejects.toThrow(
      "interval is required for reports/byTime"
    );
  });

  test("encodes path segments and rejects empty ones", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch });
    await client.listReportsByApi({ ...baseParams, serviceName: "apim/one" });
    expect(new URL(calls[0]?.url ?? "").pathname).toContain("/service/apim%2Fone/reports/byApi");
    await expect(client.listReportsByApi({ ...baseParams, subscriptionId: "" })).rejects.toThrow(
      "Path parameter must not be empty"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(collection)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listReportsByApi(baseParams)).resolves.toEqual(collection);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listReportsByGeo(baseParams).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listReportsByApi(baseParams)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listReportsByApi(baseParams)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listReportsByApi(baseParams, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols, absolute URLs and traversal", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("https://evil.test/steal")).toThrow("URL origin mismatch (SSRF blocked)");
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("URL origin mismatch (SSRF blocked)");
    expect(() => client.buildUrl("/subscriptions/../../secrets")).toThrow("Path traversal blocked");
    expect(client.buildUrl("/subscriptions/sub-1", { $top: 1 }).toString()).toBe(
      "https://management.azure.com/subscriptions/sub-1?%24top=1"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nX-Injected: 1" } });
    await expect(client.listReportsByApi(baseParams)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`.split("/reports/").pop())).toEqual([
      "byApi",
      "byUser",
      "byOperation",
      "byProduct",
      "byGeo",
      "bySubscription",
      "byTime",
      "byRequest",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("report tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "reports_list_by_api");
    if (!tool) {
      throw new Error("reports_list_by_api tool missing");
    }
    const result = await tool.handler(baseParams);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(collection));
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/reports/byApi")).toBe(true);
  });

  test("byTime tool requires an interval and rejects unknown keys", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missing = await server.callTool("reports_list_by_time", baseParams);
    expect(missing.isError).toBe(true);
    const extra = await server.callTool("reports_list_by_time", { ...baseParams, interval: "PT15M", bogus: 1 });
    expect(extra.isError).toBe(true);
    const ok = await server.callTool("reports_list_by_time", { ...baseParams, interval: "PT15M" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("interval")).toBe("PT15M");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("reports_list_by_user", { ...baseParams, filter: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("reports_list_by_user", baseParams);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(collection)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
