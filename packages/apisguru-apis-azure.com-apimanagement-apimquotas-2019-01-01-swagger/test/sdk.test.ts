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

function empty(status: number): Response {
  return new Response(null, { status });
}

const SUB = "subid";
const RG = "rg1";
const SERVICE = "apimService1";
const COUNTER = "ba";
const PERIOD = "0_P3Y6M4DT12H30M5S";
const QUOTA_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/quotas/{quotaCounterKey}";
const PERIOD_PATH = `${QUOTA_PATH}/periods/{quotaPeriodKey}`;
const RESOLVED_QUOTA = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/quotas/${COUNTER}`;
const RESOLVED_PERIOD = `${RESOLVED_QUOTA}/periods/${PERIOD}`;

const COUNTER_DETAILS: QuotaCounterContract = {
  counterKey: COUNTER,
  periodKey: PERIOD,
  periodStartTime: "2014-08-04T04:24:35Z",
  periodEndTime: "2018-02-08T16:54:40Z",
  value: { callsCount: 0, kbTransferred: 2.5625 },
};

const COUNTER_COLLECTION: QuotaCounterCollection = {
  count: 1,
  nextLink: "",
  value: [{ ...COUNTER_DETAILS, value: { callsCount: 5, kbTransferred: 2.5830078125 } }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${QUOTA_PATH}`,
      `PATCH ${QUOTA_PATH}`,
      `GET ${PERIOD_PATH}`,
      `PATCH ${PERIOD_PATH}`,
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
  test("listQuotaByCounterKeys hits the quota collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(COUNTER_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listQuotaByCounterKeys({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      quotaCounterKey: COUNTER,
    });
    expect(result.value?.[0]?.counterKey).toBe(COUNTER);
    expect(result.value?.[0]?.value?.callsCount).toBe(5);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(RESOLVED_QUOTA);
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("updateQuotaByCounterKeys PATCHes the counter value body", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = createClient({ fetch });
    const result = await client.updateQuotaByCounterKeys(
      { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE, quotaCounterKey: COUNTER },
      { callsCount: 5, kbTransferred: 2.5830078125 }
    );
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(RESOLVED_QUOTA);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ callsCount: 5, kbTransferred: 2.5830078125 });
  });

  test("getQuotaByPeriodKey reads one quota period", async () => {
    const { fetch, calls } = mockFetch(() => json(COUNTER_DETAILS));
    const client = new OrchidClient({ fetch });
    const result = await client.getQuotaByPeriodKey({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      quotaCounterKey: COUNTER,
      quotaPeriodKey: PERIOD,
    });
    expect(result).toEqual(COUNTER_DETAILS);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(RESOLVED_PERIOD);
    expect(calls[0]?.method).toBe("GET");
  });

  test("updateQuotaByPeriodKey PATCHes the period", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    await client.updateQuotaByPeriodKey(
      {
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SERVICE,
        quotaCounterKey: COUNTER,
        quotaPeriodKey: PERIOD,
      },
      { callsCount: 1, kbTransferred: 1.5 }
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(RESOLVED_PERIOD);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ callsCount: 1, kbTransferred: 1.5 });
  });

  test("honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(COUNTER_DETAILS));
    const client = new OrchidClient({ fetch });
    await client.getQuotaByPeriodKey(
      {
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SERVICE,
        quotaCounterKey: COUNTER,
        quotaPeriodKey: PERIOD,
      },
      { apiVersion: "2019-12-01-preview" }
    );
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-12-01-preview");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(COUNTER_COLLECTION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listQuotaByCounterKeys({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      quotaCounterKey: COUNTER,
    });
    expect(result).toEqual(COUNTER_COLLECTION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getQuotaByPeriodKey({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SERVICE,
        quotaCounterKey: COUNTER,
        quotaPeriodKey: PERIOD,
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
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.listQuotaByCounterKeys({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SERVICE,
        quotaCounterKey: COUNTER,
      })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.listQuotaByCounterKeys({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SERVICE,
        quotaCounterKey: COUNTER,
      })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.listQuotaByCounterKeys({
        subscriptionId: SUB,
        resourceGroupName: "../other",
        serviceName: SERVICE,
        quotaCounterKey: COUNTER,
      })
    ).rejects.toThrow("Invalid resourceGroupName");
  });

  test("rejects traversal in the quota counter key", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() =>
      client.quotaByCounterKeyPath({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SERVICE,
        quotaCounterKey: "../../secrets",
      })
    ).toThrow("Invalid quotaCounterKey");
  });

  test("rejects service names violating the OpenAPI pattern", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.listQuotaByCounterKeys({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: "-bad-",
        quotaCounterKey: COUNTER,
      })
    ).rejects.toThrow("Invalid serviceName");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(
      client.listQuotaByCounterKeys({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SERVICE,
        quotaCounterKey: COUNTER,
      })
    ).rejects.toThrow("Invalid CRLF sequence");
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
      client.getQuotaByPeriodKey(
        {
          subscriptionId: SUB,
          resourceGroupName: RG,
          serviceName: SERVICE,
          quotaCounterKey: COUNTER,
          quotaPeriodKey: PERIOD,
        },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list-by-counter-keys handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(COUNTER_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "quota_list_by_counter_keys");
    if (!tool) {
      throw new Error("list-by-counter-keys tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      quotaCounterKey: COUNTER,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(RESOLVED_QUOTA);
  });

  test("update-by-counter-keys handler PATCHes the value", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "quota_update_by_counter_keys");
    if (!tool) {
      throw new Error("update-by-counter-keys tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      quotaCounterKey: COUNTER,
      value: { callsCount: 2, kbTransferred: 0.5 },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ callsCount: 2, kbTransferred: 0.5 });
  });

  test("get-by-period-keys handler returns the period contract", async () => {
    const { fetch, calls } = mockFetch(() => json(COUNTER_DETAILS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("quota_get_by_period_keys", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      quotaCounterKey: COUNTER,
      quotaPeriodKey: PERIOD,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").periodKey).toBe(PERIOD);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(RESOLVED_PERIOD);
  });

  test("update-by-period-keys handler PATCHes the period", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("quota_update_by_period_keys", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      quotaCounterKey: COUNTER,
      quotaPeriodKey: PERIOD,
      value: { callsCount: 9 },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(RESOLVED_PERIOD);
  });

  test("handler validates input against the strict schema", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(COUNTER_COLLECTION)).fetch }));
    const invalid = await server.callTool("quota_list_by_counter_keys", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(invalid.isError).toBe(true);
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("quota_list_by_counter_keys", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      quotaCounterKey: COUNTER,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
