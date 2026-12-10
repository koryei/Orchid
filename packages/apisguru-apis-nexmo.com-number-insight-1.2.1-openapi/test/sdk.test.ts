import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NumberInsightClient,
  SDK_ENDPOINTS,
  createClient,
  type InsightPayload,
} from "../src/client.js";
import {
  AdvancedInsightInput,
  AsyncAdvancedInsightInput,
  BasicInsightInput,
  MCP_TOOLS,
  StandardInsightInput,
  createAdvancedAsyncTool,
  createAdvancedTool,
  createBasicTool,
  createStandardTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  accept: string | null;
}

const BASIC_SAMPLE = {
  request_id: "aaaaaaaa-bbbb-cccc-dddd-0123456789ab",
  international_format_number: "447700900000",
  national_format_number: "07700 900000",
  country_code: "GB",
  country_code_iso3: "GBR",
  country_name: "United Kingdom",
  country_prefix: "44",
  status: 0,
  status_message: "Success",
};

const STANDARD_SAMPLE = {
  ...BASIC_SAMPLE,
  request_price: "0.04000000",
  remaining_balance: "1.23456789",
  current_carrier: { network_code: "12345", name: "Acme Inc", country: "GB", network_type: "mobile" },
  original_carrier: { network_code: "12345", name: "Acme Inc", country: "GB", network_type: "mobile" },
  ported: "not_ported",
  caller_name: "John Smith",
  caller_type: "consumer",
};

const ADVANCED_SAMPLE = {
  ...STANDARD_SAMPLE,
  lookup_outcome: 0,
  lookup_outcome_message: "Success",
  reachable: "reachable",
  valid_number: "valid",
  roaming: { status: "roaming", roaming_country_code: "US", roaming_network_code: "12345" },
  real_time_data: { active_status: "active", handset_status: "On" },
};

const ASYNC_SAMPLE = {
  request_id: "aaaaaaaa-bbbb-cccc-dddd-0123456789ab",
  number: "447700900000",
  status: 0,
  error_text: "Success",
  request_price: "0.04000000",
  remaining_balance: "1.23456789",
};

function asObject<T>(payload: InsightPayload<T>): T {
  if (typeof payload === "string") {
    throw new Error(`expected a JSON payload but received XML: ${payload}`);
  }
  return payload;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200, contentType = "application/json"): Response {
  return new Response(body, { status, headers: { "Content-Type": contentType } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({ url: String(input), method: init?.method ?? "GET", accept: headers.get("Accept") });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const CREDS = { apiKey: "test-key", apiSecret: "test-secret" };

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all four Number Insight operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(4);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual([
      "GET /advanced/async/{format}",
      "GET /advanced/{format}",
      "GET /basic/{format}",
      "GET /standard/{format}",
    ]);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.method).toBe("GET");
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors every SDK endpoint with schema and handler", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    expect(findTool("number_insight_basic")?.path).toBe("/basic/{format}");
  });
});

describe("NumberInsightClient", () => {
  test("basic() calls GET /basic/json with credentials, number and country", async () => {
    const mock = makeFetch([jsonResponse(BASIC_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, credentials: CREDS });
    const result = asObject(await client.basic({ number: "447700900000", country: "GB" }));

    expect(result.country_name).toBe("United Kingdom");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.accept).toBe("application/json");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.nexmo.com");
    expect(url.pathname).toBe("/ni/basic/json");
    expect(url.searchParams.get("api_key")).toBe("test-key");
    expect(url.searchParams.get("api_secret")).toBe("test-secret");
    expect(url.searchParams.get("number")).toBe("447700900000");
    expect(url.searchParams.get("country")).toBe("GB");
  });

  test("standard() honours the xml format path segment and serialises cnam", async () => {
    const mock = makeFetch([rawResponse("<lookup/>", 200, "text/xml")]);
    const client = new NumberInsightClient({ fetch: mock.fetch, baseUrl: "https://example.test/ni" });
    const result = await client.standard({
      number: "447700900000",
      format: "xml",
      cnam: true,
      ...CREDS,
    });

    expect(typeof result).toBe("string");
    expect(result).toBe("<lookup/>");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/ni/standard/xml");
    expect(url.searchParams.get("cnam")).toBe("true");
    expect(url.searchParams.get("country")).toBeNull();
  });

  test("advanced() sends real_time_data and ip, and parses roaming data", async () => {
    const mock = makeFetch([jsonResponse(ADVANCED_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, credentials: CREDS });
    const result = asObject(
      await client.advanced({
        number: "447700900000",
        ip: "123.0.0.255",
        realTimeData: true,
        cnam: false,
      })
    );

    expect(result.valid_number).toBe("valid");
    expect(result.reachable).toBe("reachable");
    expect(result.roaming).toEqual({
      status: "roaming",
      roaming_country_code: "US",
      roaming_network_code: "12345",
    });
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/ni/advanced/json");
    expect(url.searchParams.get("real_time_data")).toBe("true");
    expect(url.searchParams.get("ip")).toBe("123.0.0.255");
    expect(url.searchParams.get("cnam")).toBe("false");
  });

  test("advancedAsync() requires a callback and targets /advanced/async/json", async () => {
    const mock = makeFetch([jsonResponse(ASYNC_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, credentials: CREDS });
    const result = asObject(
      await client.advancedAsync({
        number: "447700900000",
        callback: "https://example.com/callback",
      })
    );

    expect(result.error_text).toBe("Success");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/ni/advanced/async/json");
    expect(url.searchParams.get("callback")).toBe("https://example.com/callback");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ status: 1, status_message: "Busy" }, 429, { "Retry-After": "0" }),
      jsonResponse(BASIC_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, credentials: CREDS, baseDelayMs: 1 });
    const result = asObject(await client.basic({ number: "447700900000" }));

    expect(result.status).toBe(0);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses before surfacing the failure", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(STANDARD_SAMPLE),
    ]);
    const client = createClient({
      fetch: mock.fetch,
      credentials: CREDS,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    const result = asObject(await client.standard({ number: "447700900000" }));

    expect(result.caller_name).toBe("John Smith");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ status: 4, error_text: "Invalid credentials" }, 401)]);
    const client = createClient({ fetch: mock.fetch, credentials: CREDS, baseDelayMs: 1 });

    await expect(client.basic({ number: "447700900000" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, credentials: CREDS, baseDelayMs: 1 });

    await expect(client.basic({ number: "447700900000" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects missing credentials and missing number before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(BASIC_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.basic({ number: "447700900000" })).rejects.toThrow("apiKey is required");
    await expect(client.basic({ number: "447700900000", apiKey: "k" })).rejects.toThrow(
      "apiSecret is required"
    );
    await expect(client.basic({ number: "", ...CREDS })).rejects.toThrow("number is required");
    expect(mock.calls.length).toBe(0);
  });

  test("blocks CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(BASIC_SAMPLE)]);
    const client = createClient({
      fetch: mock.fetch,
      credentials: CREDS,
      headers: { "X-Trace": "abc\r\nInjected: 1" },
    });

    await expect(client.basic({ number: "447700900000" })).rejects.toThrow("CRLF");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("number_insight_basic handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(BASIC_SAMPLE)]);
    const tool = createBasicTool({ fetch: mock.fetch, credentials: CREDS });
    const parsed = tool.inputSchema.safeParse({ number: "447700900000", country: "GB" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = asObject(await tool.handler(parsed.data));
    expect(result.international_format_number).toBe("447700900000");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/ni/basic/json");
  });

  test("number_insight_standard handler forwards cnam", async () => {
    const mock = makeFetch([jsonResponse(STANDARD_SAMPLE)]);
    const tool = createStandardTool({ fetch: mock.fetch, credentials: CREDS });
    const parsed = tool.inputSchema.safeParse({ number: "447700900000", cnam: true });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = asObject(await tool.handler(parsed.data));
    expect(result.ported).toBe("not_ported");
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("cnam")).toBe("true");
  });

  test("number_insight_advanced handler returns reachability", async () => {
    const mock = makeFetch([jsonResponse(ADVANCED_SAMPLE)]);
    const tool = createAdvancedTool({ fetch: mock.fetch, credentials: CREDS });
    const parsed = tool.inputSchema.safeParse({ number: "447700900000", realTimeData: true });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = asObject(await tool.handler(parsed.data));
    expect(result.reachable).toBe("reachable");
    expect(result.real_time_data?.handset_status).toBe("On");
  });

  test("number_insight_advanced_async handler requires a callback", async () => {
    const mock = makeFetch([jsonResponse(ASYNC_SAMPLE)]);
    const tool = createAdvancedAsyncTool({ fetch: mock.fetch, credentials: CREDS });
    const parsed = tool.inputSchema.safeParse({
      number: "447700900000",
      callback: "https://example.com/callback",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = asObject(await tool.handler(parsed.data));
    expect(result.request_id).toBe(ASYNC_SAMPLE.request_id);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/ni/advanced/async/json");
  });

  test("schemas reject invalid numbers, bad country codes and unknown properties", () => {
    expect(BasicInsightInput.safeParse({ number: "abc" }).success).toBe(false);
    expect(BasicInsightInput.safeParse({ number: "447700900000", country: "gb" }).success).toBe(false);
    expect(StandardInsightInput.safeParse({ number: "447700900000", unexpected: true }).success).toBe(
      false
    );
    expect(AdvancedInsightInput.safeParse({ number: "447700900000", format: "yaml" }).success).toBe(
      false
    );
    expect(AsyncAdvancedInsightInput.safeParse({ number: "447700900000" }).success).toBe(false);
    expect(
      AsyncAdvancedInsightInput.safeParse({ number: "447700900000", callback: "https://e.test" })
        .success
    ).toBe(true);
  });
});
