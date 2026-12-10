import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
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

const scope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
  quotaCounterKey: "key-1",
};

const period = { ...scope, quotaPeriodKey: "period-1" };

const counterPath =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/quotas/key-1";

const COUNTER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/quotas/{quotaCounterKey}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${COUNTER_TEMPLATE}`,
      `PATCH ${COUNTER_TEMPLATE}`,
      `GET ${COUNTER_TEMPLATE}/periods/{quotaPeriodKey}`,
      `PATCH ${COUNTER_TEMPLATE}/periods/{quotaPeriodKey}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listQuotaByCounterKeys hits the ARM quota path with api-version", async () => {
    const payload = { value: [{ counterKey: "key-1", periodKey: "p1", value: { callsCount: 3 } }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, token: "test-token" });
    const result = await client.listQuotaByCounterKeys(scope);
    expect(result.count).toBe(1);
    expect(result.value?.[0]?.counterKey).toBe("key-1");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(counterPath);
    expect(url.searchParams.get("api-version")).toBe("2020-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("updateQuotaByCounterKeys PATCHes the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.updateQuotaByCounterKeys(scope, { properties: { callsCount: 0, kbTransferred: 0 } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { callsCount: 0, kbTransferred: 0 } });
  });

  test("getQuotaByPeriodKey uses the period path and the client subscription default", async () => {
    const contract = { counterKey: "key-1", periodKey: "period-1", value: { callsCount: 1, kbTransferred: 2 } };
    const { fetch, calls } = mockFetch(() => json(contract));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", baseUrl: "https://proxy.test/arm/" });
    const result = await client.getQuotaByPeriodKey({
      subscriptionId: "",
      resourceGroupName: scope.resourceGroupName,
      serviceName: scope.serviceName,
      quotaCounterKey: scope.quotaCounterKey,
      quotaPeriodKey: period.quotaPeriodKey,
    });
    expect(result.periodKey).toBe("period-1");
    expect(result.value?.kbTransferred).toBe(2);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://proxy.test");
    expect(url.pathname).toBe(`/arm${counterPath}/periods/period-1`);
  });

  test("updateQuotaByPeriodKey sends the period body", async () => {
    const { fetch, calls } = mockFetch(() => json({ periodKey: "period-1" }));
    const client = new OrchidClient({ fetch });
    const result = await client.updateQuotaByPeriodKey(period, { properties: { callsCount: 9 } });
    expect(result.periodKey).toBe("period-1");
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { callsCount: 9 } });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listQuotaByCounterKeys(scope);
    expect(result.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getQuotaByPeriodKey(period).catch((err: unknown) => err);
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
    await expect(client.listQuotaByCounterKeys(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listQuotaByCounterKeys(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/quotas")).toThrow("Unsupported protocol");
    const noSub = new OrchidClient({});
    expect(() => noSub.quotaPath({ ...scope, subscriptionId: "" })).toThrow("subscriptionId");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(4);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("quota_by_counter_keys_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ counterKey: "key-1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const tool = tools.find((entry) => entry.name === "quota_by_counter_keys_list_by_service");
    if (!tool) {
      throw new Error("quota_by_counter_keys_list_by_service tool missing");
    }
    const result = await tool.handler({
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
      quotaCounterKey: "key-1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"counterKey":"key-1"}]}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(counterPath);
  });

  test("quota_by_period_keys_update validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Forbidden" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("quota_by_period_keys_update", { ...period, properties: { callsCount: -1 } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("quota_by_period_keys_update", {
      ...period,
      properties: { callsCount: 1 },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
