import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  COUNTER_PARAMS,
  PERIOD_CONTRACT,
  PERIOD_PARAMS,
  PERIOD_PATH,
  PERIOD_TEMPLATE,
  QUOTA_COLLECTION,
  QUOTA_PATH,
  QUOTA_TEMPLATE,
  RESOURCE_GROUP,
  SERVICE_NAME,
  SERVICE_PARAMS,
  SUB_ID,
  UPDATE_BODY,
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
    calls.push({
      url,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${QUOTA_TEMPLATE}`,
      `PATCH ${QUOTA_TEMPLATE}`,
      `GET ${PERIOD_TEMPLATE}`,
      `PATCH ${PERIOD_TEMPLATE}`,
    ]);
    const ids = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain("QuotaByCounterKeys_ListByService");
    expect(ids).toContain("QuotaByCounterKeys_Update");
    expect(ids).toContain("QuotaByPeriodKeys_Get");
    expect(ids).toContain("QuotaByPeriodKeys_Update");
  });
});

describe("OrchidClient", () => {
  test("quotaByCounterKeysListByService hits the quota path with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.quotaByCounterKeysListByService(COUNTER_PARAMS);
    expect(result).toEqual(QUOTA_COLLECTION);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(QUOTA_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2023-03-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeNull();
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("quotaByCounterKeysUpdate sends a JSON PATCH body and resolves tokens lazily", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA_COLLECTION));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.quotaByCounterKeysUpdate(COUNTER_PARAMS, UPDATE_BODY);
    expect(result.value?.[0]?.value?.callsCount).toBe(42);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url.pathname).toBe(QUOTA_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.body).toBe(JSON.stringify(UPDATE_BODY));
    expect(refreshes).toBe(1);
  });

  test("quotaByPeriodKeysGet interpolates and encodes the period key", async () => {
    const { fetch, calls } = mockFetch(() => json(PERIOD_CONTRACT));
    const client = new OrchidClient({ fetch });
    const result = await client.quotaByPeriodKeysGet(PERIOD_PARAMS);
    expect(result.periodKey).toBe(PERIOD_CONTRACT.periodKey);
    expect(calls[0]?.url.pathname).toBe(PERIOD_PATH);
    expect(calls[0]?.url.pathname.endsWith(`/periods/${encodeURIComponent(PERIOD_PARAMS.quotaPeriodKey)}`)).toBe(true);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2023-03-01-preview");
  });

  test("quotaByPeriodKeysUpdate PATCHes the period route with a body", async () => {
    const { fetch, calls } = mockFetch(() => json(PERIOD_CONTRACT));
    const client = new OrchidClient({ fetch, apiVersion: "2023-03-01-preview" });
    const result = await client.quotaByPeriodKeysUpdate(PERIOD_PARAMS, UPDATE_BODY);
    expect(result.value?.kbTransferred).toBe(0.25);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url.pathname).toBe(PERIOD_PATH);
    expect(calls[0]?.body).toBe(JSON.stringify(UPDATE_BODY));
  });

  test("interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA_COLLECTION));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.quotaByCounterKeysListByService({ ...COUNTER_PARAMS, resourceGroupName: "rg name" });
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/rg%20name/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/quotas/${COUNTER_PARAMS.quotaCounterKey}`
    );
    expect(RESOURCE_GROUP).toBe("orchid-rg");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(QUOTA_COLLECTION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.quotaByCounterKeysListByService(COUNTER_PARAMS)).resolves.toEqual(QUOTA_COLLECTION);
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
    await expect(client.quotaByCounterKeysListByService(COUNTER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.quotaByCounterKeysListByService(COUNTER_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("returns undefined for a 204 No Content response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.quotaByPeriodKeysGet(PERIOD_PARAMS)).resolves.toBeUndefined();
  });

  test("blocks path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
  });

  test("rejects a missing path parameter and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient();
    expect(() => httpClient.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.quotaByCounterKeysListByService(COUNTER_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${QUOTA_TEMPLATE}`,
      `PATCH ${QUOTA_TEMPLATE}`,
      `GET ${PERIOD_TEMPLATE}`,
      `PATCH ${PERIOD_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("quota_by_period_keys_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PERIOD_CONTRACT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "quota_by_period_keys_get");
    if (!tool) {
      throw new Error("quota_by_period_keys_get tool missing");
    }
    const result = await tool.handler(PERIOD_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PERIOD_CONTRACT));
    expect(calls[0]?.url.pathname).toBe(PERIOD_PATH);
  });

  test("quota_by_counter_keys_update validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA_COLLECTION));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("quota_by_counter_keys_update", {
      ...COUNTER_PARAMS,
      body: { properties: { callsCount: -1 } },
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("quota_by_counter_keys_update", { ...COUNTER_PARAMS, body: UPDATE_BODY });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe(JSON.stringify(UPDATE_BODY));
  });

  test("validates service name patterns before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA_COLLECTION));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("quota_by_counter_keys_list_by_service", {
      ...SERVICE_PARAMS,
      serviceName: "-bad-",
      quotaCounterKey: "calls",
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("quota_by_counter_keys_list_by_service", COUNTER_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
