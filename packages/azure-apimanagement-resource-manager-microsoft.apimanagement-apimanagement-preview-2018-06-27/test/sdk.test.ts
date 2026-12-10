import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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

const COUNTERS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/quotas/{quotaCounterKey}";
const PERIODS_TEMPLATE = `${COUNTERS_TEMPLATE}/periods/{quotaPeriodKey}`;
const COUNTERS_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/quotas/ba";
const PERIODS_PATH = `${COUNTERS_PATH}/periods/0_P3Y6M4DT12H30M5S`;

const SAMPLE_LIST = {
  count: 1,
  nextLink: "",
  value: [
    {
      counterKey: "ba",
      periodEndTime: "2018-02-08T16:54:40Z",
      periodKey: "0_P3Y6M4DT12H30M5S",
      periodStartTime: "2014-08-04T04:24:35Z",
      value: { callsCount: 5, kbTransferred: 2.5830078125 },
    },
  ],
};

const SAMPLE_PERIOD = {
  counterKey: "ba",
  periodEndTime: "2018-02-08T16:54:40Z",
  periodKey: "0_P3Y6M4DT12H30M5S",
  periodStartTime: "2014-08-04T04:24:35Z",
  value: { callsCount: 0, kbTransferred: 2.5625 },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${COUNTERS_TEMPLATE}`,
      `PATCH ${COUNTERS_TEMPLATE}`,
      `GET ${PERIODS_TEMPLATE}`,
      `PATCH ${PERIODS_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "QuotaByCounterKeys_ListByService",
      "QuotaByCounterKeys_Update",
      "QuotaByPeriodKeys_Get",
      "QuotaByPeriodKeys_Update",
    ]);
  });
});

describe("OrchidClient", () => {
  test("quotaByCounterKeysListByService decodes the paged payload", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token-abc" });
    const page = await client.quotaByCounterKeysListByService({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      quotaCounterKey: "ba",
    });
    expect(page).toEqual(SAMPLE_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(COUNTERS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.body).toBeNull();
  });

  test("quotaByCounterKeysUpdate sends the JSON body with PATCH", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch, subscriptionId: "subid" });
    const result = await client.quotaByCounterKeysUpdate({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      quotaCounterKey: "ba",
      body: { callsCount: 0, kbTransferred: 0 },
    });
    expect(result).toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ callsCount: 0, kbTransferred: 0 }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(COUNTERS_PATH);
  });

  test("quotaByPeriodKeysGet targets the period path", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PERIOD));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const contract = await client.quotaByPeriodKeysGet({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      quotaCounterKey: "ba",
      quotaPeriodKey: "0_P3Y6M4DT12H30M5S",
    });
    expect(contract).toEqual(SAMPLE_PERIOD);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(PERIODS_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("quotaByPeriodKeysUpdate forwards a custom api-version", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.quotaByPeriodKeysUpdate({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      quotaCounterKey: "ba",
      quotaPeriodKey: "0_P3Y6M4DT12H30M5S",
      apiVersion: "2019-12-01-preview",
      body: { callsCount: 3 },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2019-12-01-preview");
    expect(calls[0]?.body).toBe(JSON.stringify({ callsCount: 3 }));
  });

  test("encodes path segments and honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/", subscriptionId: "s/1" });
    await client.quotaByCounterKeysListByService({
      resourceGroupName: "rg one",
      serviceName: "svc",
      quotaCounterKey: "k/1",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toContain("/subscriptions/s%2F1/resourceGroups/rg%20one/");
    expect(url.pathname.endsWith("/quotas/k%2F1")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE_LIST)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    const page = await client.quotaByCounterKeysListByService({
      resourceGroupName: "rg1",
      serviceName: "svc",
      quotaCounterKey: "ba",
    });
    expect(page).toEqual(SAMPLE_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .quotaByPeriodKeysGet({
        resourceGroupName: "rg1",
        serviceName: "svc",
        quotaCounterKey: "ba",
        quotaPeriodKey: "p1",
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(
      client.quotaByCounterKeysListByService({
        resourceGroupName: "rg1",
        serviceName: "svc",
        quotaCounterKey: "ba",
      })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.quotaByCounterKeysListByService({
        resourceGroupName: "rg1",
        serviceName: "svc",
        quotaCounterKey: "ba",
      })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.quotaByCounterKeysListByService(
        { resourceGroupName: "rg1", serviceName: "svc", quotaCounterKey: "ba" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: "subid" });
    expect(() => client.buildUrl("/quotas")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json({ value: [] }));
    const injected = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      headers: { "X-Test": "value\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(
      injected.quotaByCounterKeysListByService({
        resourceGroupName: "rg1",
        serviceName: "svc",
        quotaCounterKey: "ba",
      })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${COUNTERS_TEMPLATE}`,
      `PATCH ${COUNTERS_TEMPLATE}`,
      `GET ${PERIODS_TEMPLATE}`,
      `PATCH ${PERIODS_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("quota_counter_keys_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "quota_counter_keys_list_by_service");
    if (!tool) {
      throw new Error("quota_counter_keys_list_by_service tool missing");
    }
    const result = await tool.handler({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      quotaCounterKey: "ba",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_LIST);
  });

  test("quota_period_keys_update handler sends the patch body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const result = await server.callTool("quota_period_keys_update", {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      quotaCounterKey: "ba",
      quotaPeriodKey: "0_P3Y6M4DT12H30M5S",
      body: { callsCount: 2, kbTransferred: 1.5 },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("204 No Content");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe(JSON.stringify({ callsCount: 2, kbTransferred: 1.5 }));
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("quota_counter_keys_list_by_service", {
      resourceGroupName: "",
      serviceName: "svc",
      quotaCounterKey: "ba",
    });
    expect(invalid.isError).toBe(true);
    const badService = await server.callTool("quota_counter_keys_list_by_service", {
      resourceGroupName: "rg1",
      serviceName: "-bad service-",
      quotaCounterKey: "ba",
    });
    expect(badService.isError).toBe(true);
    const failure = await server.callTool("quota_counter_keys_update", {
      resourceGroupName: "rg1",
      serviceName: "svc",
      quotaCounterKey: "ba",
      body: { callsCount: 1 },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
