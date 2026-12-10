import { describe, expect, test } from "bun:test";
import {
  ApiManagementClient,
  ApiManagementError,
  SDK_ENDPOINTS,
  buildUrl,
} from "../src/client";
import type { QuotaScope } from "../src/client";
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
): ApiManagementClient {
  return new ApiManagementClient({
    baseUrl: "https://management.azure.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const SUBSCRIPTION = "00000000-0000-4000-8000-000000000000";
const scope: QuotaScope = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: "rg-apim",
  serviceName: "apim-demo",
  quotaCounterKey: "counter-1",
};
const periodScope = { ...scope, quotaPeriodKey: "2021-01-01T00:00:00Z" };
const QUOTA_URL = `https://management.azure.com/subscriptions/${SUBSCRIPTION}/resourceGroups/rg-apim/providers/Microsoft.ApiManagement/service/apim-demo/quotas/counter-1`;

const collection = {
  value: [
    {
      counterKey: "counter-1",
      periodKey: "2021-01-01T00:00:00Z",
      periodStartTime: "2021-01-01T00:00:00Z",
      periodEndTime: "2021-01-01T01:00:00Z",
      value: { callsCount: 5, kbTransferred: 1024 },
    },
  ],
  count: 1,
};

describe("ApiManagementClient", () => {
  test("listQuotaByCounterKeys issues a bearer-authenticated GET with api-version", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, collection));
    const client = makeClient(fetch);
    const result = await client.listQuotaByCounterKeys(scope);
    expect(result.count).toBe(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${QUOTA_URL}?api-version=2021-01-01-preview`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("updateQuotaByCounterKeys sends a PATCH with a JSON body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, collection));
    const client = makeClient(fetch);
    const body = { properties: { callsCount: 0, kbTransferred: 0 } };
    const result = await client.updateQuotaByCounterKeys(scope, body);
    expect(result.value?.[0]?.counterKey).toBe("counter-1");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("getQuotaByPeriodKeys interpolates the period path parameter", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { counterKey: "counter-1", value: { callsCount: 2 } })
    );
    const client = makeClient(fetch);
    const result = await client.getQuotaByPeriodKeys(periodScope);
    expect(result.value?.callsCount).toBe(2);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${QUOTA_URL}/periods/2021-01-01T00%3A00%3A00Z?api-version=2021-01-01-preview`);
  });

  test("updateQuotaByPeriodKeys PATCHes a single period", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { counterKey: "counter-1", value: { callsCount: 9 } }));
    const client = makeClient(fetch);
    const result = await client.updateQuotaByPeriodKeys(periodScope, { properties: { callsCount: 9 } });
    expect(result.value?.callsCount).toBe(9);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe(`${QUOTA_URL}/periods/2021-01-01T00%3A00%3A00Z?api-version=2021-01-01-preview`);
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, collection)
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listQuotaByCounterKeys(scope);
    expect(result.count).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "throttled" }, { "Retry-After": "1" })
        : jsonResponse(200, collection)
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const started = Date.now();
    await client.listQuotaByCounterKeys(scope);
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("surfaces an ApiManagementError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { code: "ResourceNotFound", message: "Counter not found" })
    );
    const client = makeClient(fetch);
    const caught = await client.listQuotaByCounterKeys(scope).catch((err: unknown) => err);
    expect(caught instanceof ApiManagementError).toBe(true);
    const apiError = caught as ApiManagementError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { message: string }).message).toBe("Counter not found");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const slowFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        setTimeout(() => resolve(jsonResponse(200, collection)), 200);
      })) as typeof globalThis.fetch;
    const client = new ApiManagementClient({ token: "t", fetch: slowFetch, maxRetries: 0, timeoutMs: 10 });
    await expect(client.listQuotaByCounterKeys(scope)).rejects.toThrow("aborted");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, collection));
    let counter = 0;
    const client = new ApiManagementClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listQuotaByCounterKeys(scope);
    await client.getQuotaByPeriodKeys(periodScope);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}/quotas", {
      subscriptionId: "sub 1",
    }, { "api-version": "2021-01-01-preview", filter: undefined });
    expect(url).toBe("https://management.azure.com/subscriptions/sub%201/quotas?api-version=2021-01-01-preview");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://management.azure.com", "/quotas/{key}", { key: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/quotas")).toThrow();
  });

  test("rejects CRLF injection in path parameters", () => {
    expect(() => buildUrl("https://management.azure.com", "/quotas/{key}", { key: "a\r\nX-Injected: 1" })).toThrow();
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

  test("quota_by_counter_keys_list_by_service handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, collection));
    const client = makeClient(fetch);
    const result = await callMcpTool("quota_by_counter_keys_list_by_service", scope, client);
    expect(result).toEqual(collection);
    expect(calls[0]?.url).toBe(`${QUOTA_URL}?api-version=2021-01-01-preview`);
  });

  test("quota_by_period_keys_update handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { counterKey: "counter-1", value: { callsCount: 1 } }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "quota_by_period_keys_update",
      { ...periodScope, body: { properties: { callsCount: 1 } } },
      client
    );
    expect(result).toEqual({ counterKey: "counter-1", value: { callsCount: 1 } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ properties: { callsCount: 1 } });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("quota_by_counter_keys_list_by_service");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...scope, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...scope, subscriptionId: "not-a-guid" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse(scope).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, collection));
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
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });
});
