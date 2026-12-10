import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementQuotasClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  MCP_TOOLS,
  QuotaByCounterKeysListInput,
  QuotaByCounterKeysUpdateInput,
  QuotaByPeriodKeysUpdateInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Headers;
}

const QUOTA_COUNTER = {
  Value: { callsCount: 5, kbTransferred: 2.5830078125 },
  counterKey: "ba",
  periodEndTime: "2018-02-08T16:54:40Z",
  periodKey: "0_P3Y6M4DT12H30M5S",
  periodStartTime: "2014-08-04T04:24:35Z",
};

const QUOTA_COLLECTION = {
  count: 1,
  nextLink: "",
  value: [QUOTA_COUNTER],
};

const QUOTA_COUNTER_BASE = "/quotas/{quotaCounterKey}";
const QUOTA_PERIOD_BASE = `${QUOTA_COUNTER_BASE}/{quotaPeriodKey}`;

const COUNTER_SCOPE = { quotaCounterKey: "ba" };
const PERIOD_SCOPE = { ...COUNTER_SCOPE, quotaPeriodKey: "0_P3Y6M4DT12H30M5S" };

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 4 quota operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(4);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has(`GET ${QUOTA_COUNTER_BASE}`)).toBe(true);
    expect(keys.has(`PATCH ${QUOTA_COUNTER_BASE}`)).toBe(true);
    expect(keys.has(`GET ${QUOTA_PERIOD_BASE}`)).toBe(true);
    expect(keys.has(`PATCH ${QUOTA_PERIOD_BASE}`)).toBe(true);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.operationId.length).toBeGreaterThan(0);
    }
    expect(findTool("apim_quota_by_counter_keys_list")?.path).toBe(QUOTA_COUNTER_BASE);
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(buildPath(QUOTA_PERIOD_BASE, PERIOD_SCOPE)).toBe("/quotas/ba/0_P3Y6M4DT12H30M5S");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/quotas/{quotaCounterKey}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal, CRLF and encoded dots", () => {
    expect(sanitizePathParam("ba")).toBe("ba");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("ApiManagementQuotasClient", () => {
  test("listByCounterKey calls the collection endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse(QUOTA_COLLECTION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listByCounterKey(COUNTER_SCOPE);

    expect(result?.value?.[0]?.counterKey).toBe("ba");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe("/quotas/ba");
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
  });

  test("updateByCounterKey PATCHes the JSON body", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    const body = { callsCount: 0, kbTransferred: 0 };
    await client.updateByCounterKey({ ...COUNTER_SCOPE, body });

    const call = mock.calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.body).toBe(JSON.stringify(body));
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(new URL(call?.url ?? "").pathname).toBe("/quotas/ba");
  });

  test("updateByCounterKey rejects a missing body", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    const params = { quotaCounterKey: "ba" } as unknown as Parameters<typeof client.updateByCounterKey>[0];

    await expect(client.updateByCounterKey(params)).rejects.toThrow("body is required");
    expect(mock.calls.length).toBe(0);
  });

  test("getByPeriodKey returns the quota counter contract", async () => {
    const mock = makeFetch([jsonResponse(QUOTA_COUNTER)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getByPeriodKey(PERIOD_SCOPE);

    expect(result?.periodKey).toBe("0_P3Y6M4DT12H30M5S");
    expect(result?.Value?.callsCount).toBe(5);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/quotas/ba/0_P3Y6M4DT12H30M5S");
  });

  test("updateByPeriodKey PATCHes the period endpoint", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.updateByPeriodKey({ ...PERIOD_SCOPE, body: { callsCount: 1 } });

    const call = mock.calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.body).toBe(JSON.stringify({ callsCount: 1 }));
    expect(new URL(call?.url ?? "").pathname).toBe("/quotas/ba/0_P3Y6M4DT12H30M5S");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(QUOTA_COLLECTION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listByCounterKey(COUNTER_SCOPE);

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listByCounterKey(COUNTER_SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "bad request" }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getByPeriodKey(PERIOD_SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listByCounterKey(COUNTER_SCOPE)).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty quotaCounterKey before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listByCounterKey({ quotaCounterKey: "" })).rejects.toThrow("quotaCounterKey is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an empty quotaPeriodKey before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getByPeriodKey({ ...PERIOD_SCOPE, quotaPeriodKey: "" })).rejects.toThrow(
      "quotaPeriodKey is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listByCounterKey(COUNTER_SCOPE)).rejects.toThrow(
      "Invalid CRLF sequence in x-test header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listByCounterKey(COUNTER_SCOPE)).rejects.toThrow("Unsupported protocol");
  });

  test("honours a custom baseUrl", async () => {
    const mock = makeFetch([jsonResponse(QUOTA_COLLECTION)]);
    const client = new ApiManagementQuotasClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.listByCounterKey(COUNTER_SCOPE);

    expect(mock.calls[0]?.url).toStartWith("https://example.test/quotas/ba");
  });
});

describe("MCP tool handlers", () => {
  test("apim_quota_by_counter_keys_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(QUOTA_COLLECTION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_quota_by_counter_keys_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse(COUNTER_SCOPE);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/quotas/ba");
  });

  test("apim_quota_by_counter_keys_update handler sends the counter body", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_quota_by_counter_keys_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...COUNTER_SCOPE, body: { callsCount: 3 } });
    expect(result).toEqual({ updated: true });
    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ callsCount: 3 }));
  });

  test("apim_quota_by_period_keys_get handler returns the quota contract", async () => {
    const mock = makeFetch([jsonResponse(QUOTA_COUNTER)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_quota_by_period_keys_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(PERIOD_SCOPE);
    expect(result).toEqual(QUOTA_COUNTER);
  });

  test("apim_quota_by_period_keys_update handler PATCHes the period", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_quota_by_period_keys_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...PERIOD_SCOPE, body: { kbTransferred: 1.5 } });
    expect(result).toEqual({ updated: true });
    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/quotas/ba/0_P3Y6M4DT12H30M5S");
  });
});

describe("Zod schemas", () => {
  test("QuotaByCounterKeysListInput rejects unknown properties", () => {
    expect(QuotaByCounterKeysListInput.safeParse({ ...COUNTER_SCOPE, unexpected: true }).success).toBe(false);
  });

  test("QuotaByCounterKeysListInput rejects an empty counter key", () => {
    expect(QuotaByCounterKeysListInput.safeParse({ quotaCounterKey: "" }).success).toBe(false);
  });

  test("QuotaByCounterKeysUpdateInput requires the body", () => {
    expect(QuotaByCounterKeysUpdateInput.safeParse(COUNTER_SCOPE).success).toBe(false);
    expect(QuotaByCounterKeysUpdateInput.safeParse({ ...COUNTER_SCOPE, body: { callsCount: 1 } }).success).toBe(true);
  });

  test("QuotaByPeriodKeysUpdateInput rejects a non-integer callsCount", () => {
    expect(
      QuotaByPeriodKeysUpdateInput.safeParse({ ...PERIOD_SCOPE, body: { callsCount: 1.5 } }).success
    ).toBe(false);
    expect(
      QuotaByPeriodKeysUpdateInput.safeParse({ ...PERIOD_SCOPE, body: { callsCount: 2 } }).success
    ).toBe(true);
  });
});
