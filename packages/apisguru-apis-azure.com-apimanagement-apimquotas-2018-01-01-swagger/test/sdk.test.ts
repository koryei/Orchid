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
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

function noContent(): Response {
  return new Response(null, { status: 204 });
}

const SERVICE =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1";
const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const COUNTER_PATH = `${SERVICE_TEMPLATE}/quotas/{quotaCounterKey}`;
const PERIOD_PATH = `${COUNTER_PATH}/periods/{quotaPeriodKey}`;

const SAMPLE_COLLECTION: QuotaCounterCollection = {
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

const SAMPLE_CONTRACT: QuotaCounterContract = {
  counterKey: "ba",
  periodEndTime: "2018-02-08T16:54:40Z",
  periodKey: "0_P3Y6M4DT12H30M5S",
  periodStartTime: "2014-08-04T04:24:35Z",
  value: { callsCount: 0, kbTransferred: 2.5625 },
};

const SCOPE = { resourceGroupName: "rg1", serviceName: "apimService1", quotaCounterKey: "ba" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${COUNTER_PATH}`,
      `PATCH ${COUNTER_PATH}`,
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
  test("quotaByCounterKeysListByService decodes the collection and sends auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_COLLECTION));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token-abc" });
    const result = await client.quotaByCounterKeysListByService(SCOPE);
    expect(result).toEqual(SAMPLE_COLLECTION);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE}/quotas/ba`);
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("quotaByCounterKeysUpdate PATCHes the body and resolves on 204", async () => {
    const { fetch, calls } = mockFetch(() => noContent());
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.quotaByCounterKeysUpdate(SCOPE, {
      value: { callsCount: 0, kbTransferred: 0 },
    });
    expect(result).toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ value: { callsCount: 0, kbTransferred: 0 } });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE}/quotas/ba`);
  });

  test("quotaByPeriodKeysGet encodes path segments and honours apiVersion", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_CONTRACT));
    const client = createClient({ fetch, subscriptionId: "sub/1" });
    const contract = await client.quotaByPeriodKeysGet({
      resourceGroupName: "rg one",
      serviceName: "svc",
      quotaCounterKey: "ba",
      quotaPeriodKey: "0_P3Y6M4DT12H30M5S",
      apiVersion: "2018-01-01",
    });
    expect(contract).toEqual(SAMPLE_CONTRACT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/subscriptions/sub%2F1/resourceGroups/rg%20one/");
    expect(url.pathname.endsWith("/quotas/ba/periods/0_P3Y6M4DT12H30M5S")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
  });

  test("quotaByPeriodKeysUpdate rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.quotaByPeriodKeysUpdate(
        { ...SCOPE, quotaPeriodKey: "0_P3Y6M4DT12H30M5S" },
        { value: { callsCount: 1 } }
      )
    ).rejects.toThrow("Malformed JSON response");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE_COLLECTION)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    const result = await client.quotaByCounterKeysListByService(SCOPE);
    expect(result).toEqual(SAMPLE_COLLECTION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .quotaByPeriodKeysGet({ ...SCOPE, quotaPeriodKey: "0_P3Y6M4DT12H30M5S" })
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
    await expect(client.quotaByCounterKeysListByService(SCOPE)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: "subid" });
    expect(() => client.buildUrl("/quotas")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json(SAMPLE_COLLECTION));
    const injected = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      headers: { "X-Test": "value\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(injected.quotaByCounterKeysListByService(SCOPE)).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${COUNTER_PATH}`,
      `PATCH ${COUNTER_PATH}`,
      `GET ${PERIOD_PATH}`,
      `PATCH ${PERIOD_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("quota_by_counter_keys_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "quota_by_counter_keys_list_by_service");
    if (!tool) {
      throw new Error("quota_by_counter_keys_list_by_service tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_COLLECTION);
  });

  test("quota_by_period_keys_get handler runs through the server", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_CONTRACT));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const result = await server.callTool("quota_by_period_keys_get", {
      ...SCOPE,
      quotaPeriodKey: "0_P3Y6M4DT12H30M5S",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_CONTRACT);
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/quotas/ba/periods/0_P3Y6M4DT12H30M5S")).toBe(
      true
    );
  });

  test("update handlers PATCH through the server", async () => {
    const { fetch, calls } = mockFetch(() => noContent());
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const counter = await server.callTool("quota_by_counter_keys_update", {
      ...SCOPE,
      value: { callsCount: 0, kbTransferred: 0 },
    });
    expect(counter.isError).toBeUndefined();
    const period = await server.callTool("quota_by_period_keys_update", {
      ...SCOPE,
      quotaPeriodKey: "0_P3Y6M4DT12H30M5S",
      value: { callsCount: 2 },
    });
    expect(period.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "PATCH"]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ value: { callsCount: 2 } });
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("quota_by_period_keys_get", SCOPE);
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("quota_by_counter_keys_list_by_service", SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
