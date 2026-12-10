import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type QuotaCounterCollection,
  type QuotaCounterContract,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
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

const QUOTAS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/quotas/{quotaCounterKey}";
const QUOTA_PERIOD_PATH = `${QUOTAS_PATH}/periods/{quotaPeriodKey}`;

const QUOTAS_SUFFIX =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/quotas/counter-1";
const PERIOD_SUFFIX = `${QUOTAS_SUFFIX}/periods/period-1`;

const scope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "svc-1",
  quotaCounterKey: "counter-1",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${QUOTAS_PATH}`,
      `PATCH ${QUOTAS_PATH}`,
      `GET ${QUOTA_PERIOD_PATH}`,
      `PATCH ${QUOTA_PERIOD_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "QuotaByCounterKeys_ListByService",
      "QuotaByCounterKeys_Update",
      "QuotaByPeriodKeys_Get",
      "QuotaByPeriodKeys_Update",
    ]);
  });
});

describe("OrchidClient", () => {
  test("quotaByCounterKeysList hits the quotas path and decodes the collection", async () => {
    const payload: QuotaCounterCollection = {
      value: [{ counterKey: "counter-1", periodKey: "period-1", value: { callsCount: 3 } }],
      count: 1,
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", token: "secret-token" });
    const result = await client.quotaByCounterKeysList({
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
      quotaCounterKey: "counter-1",
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(QUOTAS_SUFFIX);
    expect(url.searchParams.get("api-version")).toBe("2019-12-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("quotaByCounterKeysUpdate PATCHes the counter value as JSON", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.quotaByCounterKeysUpdate(scope, { callsCount: 12, kbTransferred: 4 });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(QUOTAS_SUFFIX);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ callsCount: 12, kbTransferred: 4 });
  });

  test("quotaByPeriodKeysGet encodes path parameters and reads one period", async () => {
    const payload: QuotaCounterContract = {
      counterKey: "counter 1",
      periodKey: "period/1",
      periodStartTime: "2020-01-01T00:00:00Z",
      periodEndTime: "2020-01-01T01:00:00Z",
      value: { callsCount: 1, kbTransferred: 2 },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    const result = await client.quotaByPeriodKeysGet({
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
      quotaCounterKey: "counter 1",
      quotaPeriodKey: "period/1",
    });
    expect(result).toEqual(payload);
    const path = new URL(calls[0]?.url ?? "").pathname;
    expect(path).toContain("/quotas/counter%201/periods/period%2F1");
  });

  test("quotaByPeriodKeysUpdate PATCHes the period value", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    await client.quotaByPeriodKeysUpdate({ ...scope, quotaPeriodKey: "period-1" }, { callsCount: 0 });
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(PERIOD_SUFFIX);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ callsCount: 0 });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json({ count: 0 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.quotaByCounterKeysList(scope)).resolves.toEqual({ count: 0 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.quotaByCounterKeysList(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", maxRetries: 3 });
    await expect(client.quotaByCounterKeysList(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", maxRetries: 0 });
    await expect(client.quotaByCounterKeysList(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "sub-1", maxRetries: 0 });
    await expect(client.quotaByCounterKeysList(scope, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/quotas")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient({ subscriptionId: "sub-1" });
    expect(() => httpsClient.buildUrl("/quotas/{quotaCounterKey}")).toThrow("Missing path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("quota_by_counter_keys_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [], count: 0 }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const tool = tools.find((entry) => entry.name === "quota_by_counter_keys_list");
    if (!tool) {
      throw new Error("quota_by_counter_keys_list tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[],\"count\":0}");
    expect(calls).toHaveLength(1);
  });

  test("quota_by_period_keys_get handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const invalid = await server.callTool("quota_by_period_keys_get", { ...scope });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("quota_by_period_keys_get", { ...scope, quotaPeriodKey: "p" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("quota_by_counter_keys_update handler sends the PATCH body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const result = await server.callTool("quota_by_counter_keys_update", {
      ...scope,
      value: { callsCount: 5 },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ callsCount: 5 });
  });

  test("quota_by_period_keys_update handler rejects unknown fields", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const rejected = await server.callTool("quota_by_period_keys_update", {
      ...scope,
      quotaPeriodKey: "p",
      value: { callsCount: 1 },
      extra: true,
    });
    expect(rejected.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const accepted = await server.callTool("quota_by_period_keys_update", {
      ...scope,
      quotaPeriodKey: "p",
      value: { kbTransferred: 9 },
    });
    expect(accepted.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ kbTransferred: 9 });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
