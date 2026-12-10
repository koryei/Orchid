import { describe, expect, test } from "bun:test";
import { ApiError, NumbersClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  BuyNumberInput,
  MCP_TOOLS,
  SearchAvailableNumbersInput,
  UpdateNumberInput,
  createBuyNumberTool,
  createCancelNumberTool,
  createListOwnedNumbersTool,
  createSearchAvailableNumbersTool,
  createUpdateNumberTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body?: string;
  contentType?: string;
}

const CREDS = { apiKey: "test-key", apiSecret: "test-secret" };

const OWNED = {
  count: 1,
  numbers: [
    {
      country: "GB",
      msisdn: "447700900000",
      type: "mobile-lvn",
      features: ["VOICE", "SMS"],
      moHttpUrl: "https://example.com/webhooks/inbound-sms",
      voiceCallbackType: "app",
    },
  ],
};

const AVAILABLE = {
  count: 1234,
  numbers: [
    { msisdn: "447700900001", country: "GB", cost: "1.25", type: "mobile-lvn", features: ["SMS"] },
  ],
};

const STATUS = { "error-code": "200", "error-code-label": "success" };

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      contentType: headers.get("Content-Type") ?? undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all five OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /account/numbers",
      "POST /number/buy",
      "POST /number/cancel",
      "GET /number/search",
      "POST /number/update",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "getOwnedNumbers",
      "buyANumber",
      "cancelANumber",
      "getAvailableNumbers",
      "updateANumber",
    ]);
  });

  test("MCP_TOOLS covers the same five endpoint/method pairs with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(5);
    const keys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort();
    expect(keys).toEqual(
      [
        "GET /account/numbers",
        "POST /number/buy",
        "POST /number/cancel",
        "GET /number/search",
        "POST /number/update",
      ].sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("buy_number")?.path).toBe("/number/buy");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("NumbersClient", () => {
  test("listOwnedNumbers sends credentials and filters as query parameters", async () => {
    const mock = makeFetch([jsonResponse(OWNED)]);
    const client = createClient({ ...CREDS, fetch: mock.fetch });
    const result = await client.listOwnedNumbers({
      country: "GB",
      has_application: false,
      size: 10,
      index: 1,
      pattern: "4477",
      search_pattern: 1,
    });

    expect(result.count).toBe(1);
    expect(result.numbers?.[0]?.msisdn).toBe("447700900000");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://rest.nexmo.com");
    expect(url.pathname).toBe("/account/numbers");
    expect(url.searchParams.get("api_key")).toBe("test-key");
    expect(url.searchParams.get("api_secret")).toBe("test-secret");
    expect(url.searchParams.get("country")).toBe("GB");
    expect(url.searchParams.get("has_application")).toBe("false");
    expect(url.searchParams.get("size")).toBe("10");
    expect(url.searchParams.get("index")).toBe("1");
    expect(url.searchParams.get("pattern")).toBe("4477");
    expect(url.searchParams.get("search_pattern")).toBe("1");
  });

  test("buyNumber posts a urlencoded form body", async () => {
    const mock = makeFetch([jsonResponse(STATUS)]);
    const client = new NumbersClient({ ...CREDS, fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.buyNumber({ country: "GB", msisdn: "447700900000" });

    expect(result["error-code"]).toBe("200");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.contentType).toBe("application/x-www-form-urlencoded");
    expect(call?.url).toStartWith("https://example.test/number/buy?");
    const form = new URLSearchParams(call?.body ?? "");
    expect(form.get("country")).toBe("GB");
    expect(form.get("msisdn")).toBe("447700900000");
  });

  test("cancelNumber posts country and msisdn to /number/cancel", async () => {
    const mock = makeFetch([jsonResponse(STATUS)]);
    const client = createClient({ ...CREDS, fetch: mock.fetch });
    await client.cancelNumber({ country: "US", msisdn: "12025550100" });

    const call = mock.calls[0];
    expect(new URL(call?.url ?? "").pathname).toBe("/number/cancel");
    const form = new URLSearchParams(call?.body ?? "");
    expect(form.get("country")).toBe("US");
    expect(form.get("msisdn")).toBe("12025550100");
  });

  test("searchAvailableNumbers sends typed filters", async () => {
    const mock = makeFetch([jsonResponse(AVAILABLE)]);
    const client = createClient({ ...CREDS, fetch: mock.fetch });
    const result = await client.searchAvailableNumbers({
      country: "GB",
      type: "mobile-lvn",
      features: "SMS,VOICE",
      size: 5,
    });

    expect(result.count).toBe(1234);
    expect(result.numbers?.[0]?.cost).toBe("1.25");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/number/search");
    expect(url.searchParams.get("country")).toBe("GB");
    expect(url.searchParams.get("type")).toBe("mobile-lvn");
    expect(url.searchParams.get("features")).toBe("SMS,VOICE");
    expect(url.searchParams.get("size")).toBe("5");
  });

  test("updateNumber posts callback settings", async () => {
    const mock = makeFetch([jsonResponse(STATUS)]);
    const client = createClient({ ...CREDS, fetch: mock.fetch });
    await client.updateNumber({
      country: "GB",
      msisdn: "447700900000",
      app_id: "aaaaaaaa-bbbb-cccc-dddd-0123456789ab",
      voiceCallbackType: "tel",
      voiceCallbackValue: "447700900001",
    });

    const form = new URLSearchParams(mock.calls[0]?.body ?? "");
    expect(form.get("app_id")).toBe("aaaaaaaa-bbbb-cccc-dddd-0123456789ab");
    expect(form.get("voiceCallbackType")).toBe("tel");
    expect(form.get("voiceCallbackValue")).toBe("447700900001");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ "error-code": "429" }, 429, { "Retry-After": "0" }),
      jsonResponse(OWNED),
    ]);
    const client = createClient({ ...CREDS, fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listOwnedNumbers();

    expect(result.count).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(AVAILABLE),
    ]);
    const client = createClient({ ...CREDS, fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.searchAvailableNumbers({ country: "GB" });

    expect(result.count).toBe(1234);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 401 without retrying", async () => {
    const mock = makeFetch([
      jsonResponse({ "error-code": "401", "error-code-label": "authentication failed" }, 401),
    ]);
    const client = createClient({ ...CREDS, fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOwnedNumbers()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ ...CREDS, fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOwnedNumbers()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects missing credentials before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(OWNED)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listOwnedNumbers()).rejects.toThrow("apiKey and apiSecret are required");
    expect(mock.calls.length).toBe(0);
  });

  test("blocks header injection through CRLF in custom headers", async () => {
    const mock = makeFetch([jsonResponse(OWNED)]);
    const client = createClient({
      ...CREDS,
      fetch: mock.fetch,
      headers: { "X-Custom": "value\r\nInjected: 1" },
    });

    await expect(client.listOwnedNumbers()).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("list_owned_numbers handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(OWNED)]);
    const tool = createListOwnedNumbersTool({ ...CREDS, fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ country: "GB", size: 2 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.numbers?.[0]?.country).toBe("GB");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("size")).toBe("2");
  });

  test("buy_number handler posts the number details", async () => {
    const mock = makeFetch([jsonResponse(STATUS)]);
    const tool = createBuyNumberTool({ ...CREDS, fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ country: "GB", msisdn: "447700900000" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result["error-code-label"]).toBe("success");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/number/buy");
  });

  test("cancel_number handler posts to /number/cancel", async () => {
    const mock = makeFetch([jsonResponse(STATUS)]);
    const tool = createCancelNumberTool({ ...CREDS, fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ country: "GB", msisdn: "447700900000" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/number/cancel");
  });

  test("search_available_numbers handler forwards filters", async () => {
    const mock = makeFetch([jsonResponse(AVAILABLE)]);
    const tool = createSearchAvailableNumbersTool({ ...CREDS, fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ country: "GB", type: "landline" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.numbers?.[0]?.msisdn).toBe("447700900001");
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("type")).toBe("landline");
  });

  test("update_number handler posts callback configuration", async () => {
    const mock = makeFetch([jsonResponse(STATUS)]);
    const tool = createUpdateNumberTool({ ...CREDS, fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      country: "GB",
      msisdn: "447700900000",
      moHttpUrl: "https://example.com/hook",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    const form = new URLSearchParams(mock.calls[0]?.body ?? "");
    expect(form.get("moHttpUrl")).toBe("https://example.com/hook");
  });

  test("schemas reject invalid or unknown input", () => {
    expect(BuyNumberInput.safeParse({ country: "GB" }).success).toBe(false);
    expect(BuyNumberInput.safeParse({ country: "GBR", msisdn: "1" }).success).toBe(false);
    expect(SearchAvailableNumbersInput.safeParse({ country: "GB", type: "fax" }).success).toBe(false);
    expect(UpdateNumberInput.safeParse({ country: "GB", msisdn: "1", unexpected: true }).success).toBe(
      false
    );
  });
});
