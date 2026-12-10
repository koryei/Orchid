import { describe, expect, test } from "bun:test";
import {
  ApiManagementError,
  ApiManagementReportsClient,
  SDK_ENDPOINTS,
  buildUrl,
} from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): ApiManagementReportsClient {
  return new ApiManagementReportsClient({
    baseUrl: "https://management.azure.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "svc-1" };
const servicePrefix =
  "https://management.azure.com/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1";

describe("ApiManagementReportsClient", () => {
  test("reportsListByApi issues an authenticated GET with filter and api-version", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { value: [{ name: "api-1", callCountSuccess: 3 }], count: 1 })
    );
    const client = makeClient(fetch);
    const result = await client.reportsListByApi(scope, { filter: "timestamp ge datetime'2024-01-01'" });
    expect(result.count).toBe(1);
    expect(result.value?.[0]?.name).toBe("api-1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toContain(`${servicePrefix}/reports/byApi`);
    expect(calls[0]?.url).toContain("api-version=2019-12-01-preview");
    expect(calls[0]?.url).toContain("%24filter=timestamp");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("reportsListByUser forwards top, skip and orderby query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [] }));
    const client = makeClient(fetch);
    await client.reportsListByUser(scope, { filter: "userId eq 'u1'", top: 10, skip: 5, orderby: "callCountTotal desc" });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname.endsWith("/reports/byUser")).toBe(true);
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("$orderby")).toBe("callCountTotal desc");
    expect(url.searchParams.get("$filter")).toBe("userId eq 'u1'");
  });

  test("reportsListByTime includes the required interval parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ interval: "PT1H" }] }));
    const client = makeClient(fetch);
    const result = await client.reportsListByTime(scope, { filter: "timestamp ge datetime'2024-01-01'", interval: "PT1H" });
    expect(result.value?.[0]?.interval).toBe("PT1H");
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname.endsWith("/reports/byTime")).toBe(true);
    expect(url.searchParams.get("interval")).toBe("PT1H");
  });

  test("every report operation targets its own path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [] }));
    const client = makeClient(fetch);
    const opts = { filter: "timestamp ge datetime'2024-01-01'" };
    await client.reportsListByOperation(scope, opts);
    await client.reportsListByProduct(scope, opts);
    await client.reportsListByGeo(scope, opts);
    await client.reportsListBySubscription(scope, opts);
    await client.reportsListByRequest(scope, opts);
    const paths = calls.map((call) => new URL(call.url).pathname.split("/reports/")[1]);
    expect(paths).toEqual(["byOperation", "byProduct", "byGeo", "bySubscription", "byRequest"]);
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { value: [{ name: "api-1" }] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.reportsListByApi(scope, { filter: "x" });
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { value: [] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    await client.reportsListByRequest(scope, { filter: "x" });
    expect(calls).toHaveLength(2);
  });

  test("surfaces an ApiManagementError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: "NotFound", message: "Service not found" } })
    );
    const client = makeClient(fetch);
    const err = await client.reportsListByGeo(scope, { filter: "x" }).catch((caught: unknown) => caught);
    expect(err instanceof ApiManagementError).toBe(true);
    const apiError = err as ApiManagementError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Service not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [] }));
    let counter = 0;
    const client = new ApiManagementReportsClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.reportsListByProduct(scope, { filter: "x" });
    await client.reportsListBySubscription(scope, { filter: "x" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://management.azure.com",
      "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service/{serviceName}",
      { subscriptionId: "sub 1", serviceName: "svc-1" },
      { "api-version": "2019-12-01-preview", skip: undefined }
    );
    expect(url).toBe(
      "https://management.azure.com/subscriptions/sub%201/providers/Microsoft.ApiManagement/service/svc-1?api-version=2019-12-01-preview"
    );
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}", { subscriptionId: "../admin" })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/subscriptions/{subscriptionId}", { subscriptionId: "s" })).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}/reports")).toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://management.azure.com", "/reports", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("reports_list_by_api handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ name: "api-1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("reports_list_by_api", { ...scope, filter: "x", top: 3 }, client);
    expect(result).toEqual({ value: [{ name: "api-1" }] });
    expect(String(calls[0]?.url)).toContain(`${servicePrefix}/reports/byApi`);
    expect(new URL(String(calls[0]?.url)).searchParams.get("$top")).toBe("3");
  });

  test("reports_list_by_time handler validates and forwards interval", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [] }));
    const client = makeClient(fetch);
    await callMcpTool("reports_list_by_time", { ...scope, filter: "x", interval: "PT15M" }, client);
    expect(new URL(String(calls[0]?.url)).searchParams.get("interval")).toBe("PT15M");
  });

  test("rejects arguments that violate the strict input schema", async () => {
    const tool = MCP_TOOLS_BY_NAME.get("reports_list_by_geo");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...scope, filter: "x", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...scope, filter: "x" }).success).toBe(true);
    const byTime = MCP_TOOLS_BY_NAME.get("reports_list_by_time");
    expect(byTime?.inputSchema.safeParse({ ...scope, filter: "x" }).success).toBe(false);
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    await expect(callMcpTool("reports_list_by_geo", { filter: "x" }, makeClient(fetch))).rejects.toThrow();
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/subscriptions/")).toBe(true);
      expect(ep.method).toBe("GET");
    }
  });
});
