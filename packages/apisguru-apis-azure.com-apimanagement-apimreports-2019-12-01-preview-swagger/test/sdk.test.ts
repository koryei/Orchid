import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  BASE_PARAMS,
  BY_API_PATH,
  BY_GEO_PATH,
  BY_OPERATION_PATH,
  BY_PRODUCT_PATH,
  BY_REQUEST_PATH,
  BY_SUBSCRIPTION_PATH,
  BY_TIME_PATH,
  BY_USER_PATH,
  GEO_PAGE,
  REPORT_PAGE,
  REQUEST_PAGE,
  SERVICE_ROOT,
  resolvePath,
} from "./fixtures";

interface Recorded {
  url: URL;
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
    calls.push({ url, method: init?.method ?? "GET", headers });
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

const ALL_ENDPOINTS: readonly { method: string; path: string; operationId: string }[] = [
  { method: "GET", path: BY_API_PATH, operationId: "Reports_ListByApi" },
  { method: "GET", path: BY_GEO_PATH, operationId: "Reports_ListByGeo" },
  { method: "GET", path: BY_OPERATION_PATH, operationId: "Reports_ListByOperation" },
  { method: "GET", path: BY_PRODUCT_PATH, operationId: "Reports_ListByProduct" },
  { method: "GET", path: BY_REQUEST_PATH, operationId: "Reports_ListByRequest" },
  { method: "GET", path: BY_SUBSCRIPTION_PATH, operationId: "Reports_ListBySubscription" },
  { method: "GET", path: BY_TIME_PATH, operationId: "Reports_ListByTime" },
  { method: "GET", path: BY_USER_PATH, operationId: "Reports_ListByUser" },
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(ALL_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(
      ALL_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual(
      ALL_ENDPOINTS.map((entry) => entry.operationId)
    );
  });
});

describe("OrchidClient", () => {
  test("reportsListByApi hits the byApi path with api-version, filter and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(REPORT_PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.reportsListByApi(BASE_PARAMS);
    expect(result).toEqual(REPORT_PAGE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(resolvePath(BY_API_PATH));
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-12-01-preview");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe(BASE_PARAMS.filter);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("every report method targets its own OpenAPI path", async () => {
    const { fetch, calls } = mockFetch(() => json(REPORT_PAGE));
    const client = new OrchidClient({ fetch });
    await client.reportsListByApi(BASE_PARAMS);
    await client.reportsListByGeo(BASE_PARAMS);
    await client.reportsListByOperation(BASE_PARAMS);
    await client.reportsListByProduct(BASE_PARAMS);
    await client.reportsListByRequest(BASE_PARAMS);
    await client.reportsListBySubscription(BASE_PARAMS);
    await client.reportsListByTime({ ...BASE_PARAMS, interval: "PT15M" });
    await client.reportsListByUser(BASE_PARAMS);
    expect(calls.map((call) => call.url.pathname)).toEqual(ALL_ENDPOINTS.map((entry) => resolvePath(entry.path)));
  });

  test("forwards $top, $skip, $orderby and interval query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(REPORT_PAGE));
    const client = createClient({ fetch, apiVersion: "custom-version" });
    await client.reportsListByApi({ ...BASE_PARAMS, top: 10, skip: 5, orderby: "callCountSuccess desc" });
    await client.reportsListByTime({ ...BASE_PARAMS, interval: "PT30M" });
    const first = calls[0]?.url.searchParams;
    expect(first?.get("$top")).toBe("10");
    expect(first?.get("$skip")).toBe("5");
    expect(first?.get("$orderby")).toBe("callCountSuccess desc");
    expect(first?.get("api-version")).toBe("custom-version");
    expect(calls[1]?.url.searchParams.get("interval")).toBe("PT30M");
    expect(calls[1]?.url.pathname).toBe(resolvePath(BY_TIME_PATH));
  });

  test("omits undefined optional query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.reportsListByGeo(BASE_PARAMS);
    const params = calls[0]?.url.searchParams;
    expect(params?.has("$top")).toBe(false);
    expect(params?.has("$skip")).toBe(false);
    expect(params?.has("$orderby")).toBe(false);
    expect(params?.has("interval")).toBe(false);
  });

  test("returns typed request reports from reportsListByRequest", async () => {
    const { fetch, calls } = mockFetch(() => json(REQUEST_PAGE));
    const client = new OrchidClient({ fetch });
    const result = await client.reportsListByRequest(BASE_PARAMS);
    expect(result.value?.[0]?.method).toBe("GET");
    expect(result.value?.[0]?.responseCode).toBe(404);
    expect(calls[0]?.url.pathname).toBe(resolvePath(BY_REQUEST_PATH));
  });

  test("returns geography reports from reportsListByGeo", async () => {
    const { fetch } = mockFetch(() => json(GEO_PAGE));
    const client = new OrchidClient({ fetch });
    const result = await client.reportsListByGeo(BASE_PARAMS);
    expect(result.value?.[0]?.country).toBe("US");
  });

  test("resolves a function access token lazily on each request", async () => {
    const { fetch, calls } = mockFetch(() => json(REPORT_PAGE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.reportsListByApi(BASE_PARAMS);
    await client.reportsListByUser(BASE_PARAMS);
    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual(["Bearer token-1", "Bearer token-2"]);
    expect(refreshes).toBe(2);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(REPORT_PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.reportsListByProduct(BASE_PARAMS)).resolves.toEqual(REPORT_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.reportsListBySubscription(BASE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.reportsListByOperation(BASE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.reportsListByTime({ ...BASE_PARAMS, interval: "PT15M" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("blocks path traversal and missing path parameters", () => {
    const template = `${SERVICE_ROOT}/reports/byApi`;
    const client = new OrchidClient();
    expect(() => client.buildUrl(template, { ...BASE_PARAMS, resourceGroupName: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(template, { ...BASE_PARAMS, serviceName: "a/b" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(template, { subscriptionId: BASE_PARAMS.subscriptionId })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(`${SERVICE_ROOT}/reports/byApi`, BASE_PARAMS)).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(REPORT_PAGE));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.reportsListByGeo(BASE_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.reportsListByUser(BASE_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS).toHaveLength(ALL_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      ALL_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(ALL_ENDPOINTS.map((entry) => entry.operationId));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("every tool handler executes the matching SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(REPORT_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    for (const tool of tools) {
      const input = tool.operationId === "Reports_ListByTime" ? { ...BASE_PARAMS, interval: "PT15M" } : BASE_PARAMS;
      const result = await tool.handler({ ...input, top: 5 });
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe(JSON.stringify(REPORT_PAGE));
    }
    expect(calls.map((call) => call.url.pathname)).toEqual(ALL_ENDPOINTS.map((entry) => resolvePath(entry.path)));
    for (const call of calls) {
      expect(call.url.searchParams.get("$top")).toBe("5");
    }
  });

  test("rejects input missing the required $filter parameter", async () => {
    const { fetch } = mockFetch(() => json(REPORT_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const result = await tools[0]?.handler({
      subscriptionId: BASE_PARAMS.subscriptionId,
      resourceGroupName: BASE_PARAMS.resourceGroupName,
      serviceName: BASE_PARAMS.serviceName,
    });
    expect(result?.isError).toBe(true);
  });

  test("rejects a malformed interval for reports_list_by_time", async () => {
    const { fetch, calls } = mockFetch(() => json(REPORT_PAGE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("reports_list_by_time", { ...BASE_PARAMS, interval: "fifteen minutes" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("reports_list_by_api", { ...BASE_PARAMS, serviceName: "bad name!" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("reports_list_by_api", BASE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-apimanagement-apimreports-2019-12-01-preview-swagger");
  });
});
