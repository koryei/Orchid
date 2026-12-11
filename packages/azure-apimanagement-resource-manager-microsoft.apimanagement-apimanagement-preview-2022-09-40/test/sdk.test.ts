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

const pathParams = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
  quotaCounterKey: "call-rate-limit",
};

const periodParams = { ...pathParams, quotaPeriodKey: "2022-09-01T00:00:00Z" };

const counterContract = {
  counterKey: "call-rate-limit",
  periodKey: "2022-09-01T00:00:00Z",
  periodStartTime: "2022-09-01T00:00:00Z",
  periodEndTime: "2022-09-02T00:00:00Z",
  value: { callsCount: 12, kbTransferred: 4 },
};

const expectedPath =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/quotas/call-rate-limit";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/quotas/{quotaCounterKey}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/quotas/{quotaCounterKey}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/quotas/{quotaCounterKey}/periods/{quotaPeriodKey}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/quotas/{quotaCounterKey}/periods/{quotaPeriodKey}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("lists quota counter values and targets the documented path", async () => {
    const payload = { value: [counterContract], count: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiVersion: "2022-09-01-preview" });
    const result = await client.quotaByCounterKeysListByService(pathParams);
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(expectedPath);
    expect(url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("patches quota counter values with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, accessToken: "token-abc" });
    await client.quotaByCounterKeysUpdate(pathParams, { properties: { callsCount: 0, kbTransferred: 0 } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { callsCount: 0, kbTransferred: 0 } });
  });

  test("gets a single quota period and encodes the period key", async () => {
    const { fetch, calls } = mockFetch(() => json(counterContract));
    const client = new OrchidClient({ fetch });
    const result = await client.quotaByPeriodKeysGet(periodParams);
    expect(result).toEqual(counterContract);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${expectedPath}/periods/${encodeURIComponent(periodParams.quotaPeriodKey)}`);
  });

  test("patches a single quota period", async () => {
    const { fetch, calls } = mockFetch(() => json(counterContract));
    const client = new OrchidClient({ fetch });
    const result = await client.quotaByPeriodKeysUpdate(periodParams, { properties: { callsCount: 3 } });
    expect(result).toEqual(counterContract);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toContain("/periods/");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.quotaByCounterKeysListByService(pathParams)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.quotaByPeriodKeysGet(periodParams).catch((err: unknown) => err);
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
    await expect(client.quotaByCounterKeysListByService(pathParams)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.quotaByPeriodKeysGet(periodParams)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.quotaByCounterKeysListByService(pathParams, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects cross-origin base URLs and unsafe path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/quotas")).toThrow("Unsupported protocol");
    const safeClient = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => safeClient.quotaByCounterKeysListByService({ ...pathParams, serviceName: ".." })).toThrow(
      "Invalid path parameter"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/quotas/{quotaCounterKey}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/quotas/{quotaCounterKey}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/quotas/{quotaCounterKey}/periods/{quotaPeriodKey}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/quotas/{quotaCounterKey}/periods/{quotaPeriodKey}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [counterContract] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "quota_by_counter_keys_list_by_service");
    if (!tool) {
      throw new Error("quota_by_counter_keys_list_by_service tool missing");
    }
    const result = await tool.handler(pathParams);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [counterContract] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(expectedPath);
  });

  test("update handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("quota_by_counter_keys_update", { ...pathParams, body: { bad: true } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("quota_by_counter_keys_update", { ...pathParams, body: {} });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("period handlers round-trip through the mock server", async () => {
    const { fetch } = mockFetch(() => json(counterContract));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const got = await server.callTool("quota_by_period_keys_get", periodParams);
    expect(got.isError).toBeUndefined();
    expect(JSON.parse(got.content[0]?.text ?? "{}")).toEqual(counterContract);
    const patched = await server.callTool("quota_by_period_keys_update", {
      ...periodParams,
      body: { properties: { callsCount: 1 } },
    });
    expect(patched.isError).toBeUndefined();
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
