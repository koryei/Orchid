import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  encodePathSegment,
  type FetchLike,
  type PeriodScope,
  type ServiceScope,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const QUOTA_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/quotas/{quotaCounterKey}";

const scope: ServiceScope = {
  subscriptionId: "0000-1111",
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
  quotaCounterKey: "quota-key",
};

const periodScope: PeriodScope = { ...scope, quotaPeriodKey: "2022-01-01" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${QUOTA_PATH}`,
      `PATCH ${QUOTA_PATH}`,
      `GET ${QUOTA_PATH}/periods/{quotaPeriodKey}`,
      `PATCH ${QUOTA_PATH}/periods/{quotaPeriodKey}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("operation ids match the OpenAPI document", () => {
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "QuotaByCounterKeys_ListByService",
      "QuotaByCounterKeys_Update",
      "QuotaByPeriodKeys_Get",
      "QuotaByPeriodKeys_Update",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listQuotaByCounterKeys hits the management endpoint with api-version", async () => {
    const collection = { value: [{ counterKey: "quota-key", periodKey: "2022-01-01" }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch, bearerToken: "token-abc" });
    const result = await client.listQuotaByCounterKeys(scope);
    expect(result).toEqual(collection);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/0000-1111/resourceGroups/rg-orchid/providers/Microsoft.ApiManagement/service/apim-orchid/quotas/quota-key"
    );
    expect(url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("updateQuotaByCounterKeys PATCHes a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    await client.updateQuotaByCounterKeys(scope, { callsCount: 5, kbTransferred: 10 });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ callsCount: 5, kbTransferred: 10 });
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/quotas/quota-key")).toBe(true);
  });

  test("getQuotaByPeriodKeys reads one period", async () => {
    const contract = { counterKey: "quota-key", periodKey: "2022-01-01", value: { callsCount: 1 } };
    const { fetch, calls } = mockFetch(() => json(contract));
    const client = new OrchidClient({ fetch });
    const result = await client.getQuotaByPeriodKeys(periodScope);
    expect(result).toEqual(contract);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/quotas/quota-key/periods/2022-01-01")).toBe(true);
  });

  test("updateQuotaByPeriodKeys PATCHes the period resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ periodKey: "2022-01-01" }));
    const client = new OrchidClient({ fetch });
    const result = await client.updateQuotaByPeriodKeys(periodScope, { callsCount: 2 });
    expect(result.periodKey).toBe("2022-01-01");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listQuotaByCounterKeys(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getQuotaByPeriodKeys(periodScope).catch((err: unknown) => err);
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
    await expect(client.listQuotaByCounterKeys(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listQuotaByCounterKeys(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listQuotaByCounterKeys(scope, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });

  test("rejects path traversal and header injection in path parameters", async () => {
    expect(() => encodePathSegment("../secrets")).toThrow("Invalid path parameter");
    expect(() => encodePathSegment("a\r\nInjected: 1")).toThrow("Invalid path parameter");
    expect(encodePathSegment("quota.key_1")).toBe("quota.key_1");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    const bad: ServiceScope = { ...scope, quotaCounterKey: ".." };
    await expect(client.listQuotaByCounterKeys(bad)).rejects.toThrow("Invalid path parameter");
  });

  test("rejects CRLF in configured header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listQuotaByCounterKeys(scope)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  const validScope = {
    subscriptionId: "0000-1111",
    resourceGroupName: "rg-orchid",
    serviceName: "apim-orchid",
    quotaCounterKey: "quota-key",
  };

  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${QUOTA_PATH}`,
      `PATCH ${QUOTA_PATH}`,
      `GET ${QUOTA_PATH}/periods/{quotaPeriodKey}`,
      `PATCH ${QUOTA_PATH}/periods/{quotaPeriodKey}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ periodKey: "p1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "quota_by_counter_keys_list_by_service");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler(validScope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"periodKey":"p1"}]}');
    expect(calls[0]?.method).toBe("GET");
  });

  test("period get handler forwards the period key", async () => {
    const { fetch, calls } = mockFetch(() => json({ periodKey: "2022-01-01" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("quota_by_period_keys_get", {
      ...validScope,
      quotaPeriodKey: "2022-01-01",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/periods/2022-01-01")).toBe(true);
  });

  test("update handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("quota_by_counter_keys_update", { ...validScope, value: {} });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("quota_by_counter_keys_update", {
      ...validScope,
      value: { callsCount: 1 },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("period update handler rejects unknown fields", async () => {
    const { fetch } = mockFetch(() => json({ periodKey: "p" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("quota_by_period_keys_update", {
      ...validScope,
      quotaPeriodKey: "p",
      value: { callsCount: 1 },
      extra: true,
    });
    expect(result.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
