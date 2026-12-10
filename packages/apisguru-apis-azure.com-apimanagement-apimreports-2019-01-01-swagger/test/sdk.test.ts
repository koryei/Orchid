import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ReportParams,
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

const baseParams: ReportParams = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim1",
  filter: "timestamp ge datetime'2017-06-01T00:00:00'",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(8);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "GET")).toBe(true);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("Reports_"))).toBe(true);
    expect(SDK_ENDPOINTS.map((entry) => entry.path.endsWith("/byTime"))).toContain(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.path)).size).toBe(8);
  });
});

describe("OrchidClient", () => {
  test("listByApi renders path params and OData query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ count: 1, value: [{ apiId: "/apis/1" }] }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const page = await client.listByApi({ ...baseParams, top: 10, skip: 5, orderby: "bandwidth" });
    expect(page.count).toBe(1);
    expect(page.value).toEqual([{ apiId: "/apis/1" }]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim1/reports/byApi"
    );
    expect(url.searchParams.get("$filter")).toBe(baseParams.filter);
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("$orderby")).toBe("bandwidth");
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listByTime forwards the required interval parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listByTime({ ...baseParams, interval: "PT15M", apiVersion: "2019-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/reports/byTime")).toBe(true);
    expect(url.searchParams.get("interval")).toBe("PT15M");
  });

  test("listByRequest decodes request report records", async () => {
    const record = { requestId: "req-1", responseCode: 404, method: "GET" };
    const { fetch, calls } = mockFetch(() => json({ value: [record] }));
    const client = new OrchidClient({ fetch });
    const page = await client.listByRequest(baseParams);
    expect(page.value?.[0]?.requestId).toBe("req-1");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/reports/byRequest")).toBe(true);
  });

  test("every report method targets its own path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listByApi(baseParams);
    await client.listByGeo(baseParams);
    await client.listByOperation(baseParams);
    await client.listByProduct(baseParams);
    await client.listByRequest(baseParams);
    await client.listBySubscription(baseParams);
    await client.listByTime({ ...baseParams, interval: "PT15M" });
    await client.listByUser(baseParams);
    const suffixes = calls.map((call) => new URL(call.url).pathname.split("/reports/")[1]);
    expect(suffixes).toEqual([
      "byApi",
      "byGeo",
      "byOperation",
      "byProduct",
      "byRequest",
      "bySubscription",
      "byTime",
      "byUser",
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listByUser(baseParams)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listByApi(baseParams).catch((err: unknown) => err);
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
    await expect(client.listByGeo(baseParams)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listByProduct(baseParams)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listBySubscription({ ...baseParams, signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/reports/byApi", { subscriptionId: "s" })).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient({ baseUrl: "https://example.test" });
    expect(() => httpsClient.buildUrl("/reports/{subscriptionId}", {})).toThrow("Missing path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(8);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ count: 0, value: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "reports_list_by_api");
    if (!tool) {
      throw new Error("reports_list_by_api tool missing");
    }
    const result = await tool.handler(baseParams);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ count: 0, value: [] }));
    expect(calls).toHaveLength(1);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("reports_list_by_time", { ...baseParams });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("reports_list_by_user", baseParams);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
