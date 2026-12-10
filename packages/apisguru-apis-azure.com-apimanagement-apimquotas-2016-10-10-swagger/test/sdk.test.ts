import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  QUOTA_COUNTER,
  QUOTA_COUNTER_KEY,
  QUOTA_COUNTERS,
  QUOTA_PAYLOAD,
  QUOTA_PERIOD_KEY,
  QUOTA_PERIOD_PATH,
  QUOTA_PERIOD_TEMPLATE,
  QUOTAS_PATH,
  QUOTAS_TEMPLATE,
  RESOURCE_GROUP,
  SERVICE_NAME,
  SUB_ID,
} from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

const COUNTER_PARAMS = { ...SERVICE_PARAMS, quotaCounterKey: QUOTA_COUNTER_KEY } as const;

const PERIOD_PARAMS = { ...COUNTER_PARAMS, quotaPeriodKey: QUOTA_PERIOD_KEY } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${QUOTAS_TEMPLATE}`,
      `PATCH ${QUOTAS_TEMPLATE}`,
      `GET ${QUOTA_PERIOD_TEMPLATE}`,
      `PATCH ${QUOTA_PERIOD_TEMPLATE}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("quotaByCounterKeysListByService hits the quotas path with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA_COUNTERS));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.quotaByCounterKeysListByService(COUNTER_PARAMS);
    expect(result).toEqual(QUOTA_COUNTERS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(QUOTAS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2016-10-10");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("quotaByCounterKeysUpdate PATCHes the JSON quota value body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.quotaByCounterKeysUpdate({ ...COUNTER_PARAMS, body: QUOTA_PAYLOAD })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url.pathname).toBe(QUOTAS_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(QUOTA_PAYLOAD);
  });

  test("quotaByPeriodKeysGet returns the quota counter contract for the period", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA_COUNTER));
    const result = await createClient({ fetch }).quotaByPeriodKeysGet(PERIOD_PARAMS);
    expect(result).toEqual(QUOTA_COUNTER);
    expect(calls[0]?.url.pathname).toBe(QUOTA_PERIOD_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("quotaByPeriodKeysUpdate PATCHes the period-specific quota value", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    await new OrchidClient({ fetch }).quotaByPeriodKeysUpdate({ ...PERIOD_PARAMS, body: QUOTA_PAYLOAD });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url.pathname).toBe(QUOTA_PERIOD_PATH);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(QUOTA_PAYLOAD);
  });

  test("interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA_COUNTER));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.quotaByPeriodKeysGet({
      ...SERVICE_PARAMS,
      resourceGroupName: "rg name",
      quotaCounterKey: "counter a",
      quotaPeriodKey: "period a",
    });
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/rg%20name/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/quotas/counter%20a/period%20a`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(QUOTA_COUNTERS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.quotaByCounterKeysListByService(COUNTER_PARAMS)).resolves.toEqual(QUOTA_COUNTERS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.quotaByPeriodKeysGet(PERIOD_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.quotaByPeriodKeysGet(PERIOD_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.quotaByCounterKeysListByService(COUNTER_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, CRLF headers, missing params and non-http base URLs", async () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/quotas", { subscriptionId: "../other" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/quotas")).toThrow(
      "Missing required path parameter"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json(QUOTA_COUNTER));
    const crlf = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(crlf.quotaByPeriodKeysGet(PERIOD_PARAMS)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.quotaByCounterKeysListByService(COUNTER_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("resolves async token providers and honours apiVersion overrides", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA_COUNTERS));
    const client = new OrchidClient({ fetch, accessToken: async () => "async-token" });
    await client.quotaByCounterKeysListByService(COUNTER_PARAMS, { apiVersion: "2019-01-01" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer async-token");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("times out an unresponsive request through AbortController", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timed out")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 1, maxRetries: 0 });
    await expect(client.quotaByCounterKeysListByService(COUNTER_PARAMS)).rejects.toThrow("timed out");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${QUOTAS_TEMPLATE}`,
      `PATCH ${QUOTAS_TEMPLATE}`,
      `GET ${QUOTA_PERIOD_TEMPLATE}`,
      `PATCH ${QUOTA_PERIOD_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("quota_by_period_keys_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(QUOTA_COUNTER));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "quota_by_period_keys_get");
    if (!tool) {
      throw new Error("quota_by_period_keys_get tool missing");
    }
    const result = await tool.handler(PERIOD_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(QUOTA_COUNTER));
  });

  test("quota_by_counter_keys_list_by_service returns the counter collection", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA_COUNTERS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("quota_by_counter_keys_list_by_service", COUNTER_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(QUOTA_COUNTERS));
    expect(calls[0]?.url.pathname).toBe(QUOTAS_PATH);
  });

  test("update handlers forward counter values to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const counter = await server.callTool("quota_by_counter_keys_update", {
      ...COUNTER_PARAMS,
      ...QUOTA_PAYLOAD,
    });
    expect(counter.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(QUOTA_PAYLOAD);

    const period = await server.callTool("quota_by_period_keys_update", {
      ...PERIOD_PARAMS,
      ...QUOTA_PAYLOAD,
    });
    expect(period.isError).toBeUndefined();
    expect(calls[1]?.method).toBe("PATCH");
    expect(calls[1]?.url.pathname).toBe(QUOTA_PERIOD_PATH);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(QUOTA_PAYLOAD);
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("quota_by_period_keys_get", {
      ...PERIOD_PARAMS,
      quotaCounterKey: "bad#id",
    });
    expect(invalid.isError).toBe(true);
    const invalidService = await server.callTool("quota_by_counter_keys_list_by_service", {
      ...SERVICE_PARAMS,
      serviceName: "1invalid",
    });
    expect(invalidService.isError).toBe(true);
    const failure = await server.callTool("quota_by_period_keys_get", PERIOD_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.tools).toHaveLength(SDK_ENDPOINTS.length);
  });
});
