import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ConvertCurrencyClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { ConvertCurrencyInput, MCP_TOOLS, createConvertCurrencyTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE = {
  Code: "Success",
  Credits: "4998",
  Converted: "108.42",
  Currency: "USD",
};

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
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /convertcurrency", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/convertcurrency");
    expect(endpoint?.operationId).toBe("convertcurrency");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === "/convertcurrency");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("convert_currency")?.path).toBe("/convertcurrency");
  });
});

describe("ConvertCurrencyClient", () => {
  test("sends query parameters for license, from, to and amount", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.convertCurrency({
      license: "test-license",
      from: "EUR",
      to: "USD",
      amount: "100",
    });

    expect(result.Converted).toBe("108.42");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.interzoid.com");
    expect(url.pathname).toBe("/convertcurrency");
    expect(url.searchParams.get("license")).toBe("test-license");
    expect(url.searchParams.get("from")).toBe("EUR");
    expect(url.searchParams.get("to")).toBe("USD");
    expect(url.searchParams.get("amount")).toBe("100");
  });

  test("parses the full conversion payload", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new ConvertCurrencyClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.convertCurrency({ license: "k", from: "GBP", to: "JPY", amount: "12.5" });

    expect(result.Code).toBe("Success");
    expect(result.Currency).toBe("USD");
    expect(result.Credits).toBe("4998");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/convertcurrency?");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.convertCurrency({ license: "k", from: "EUR", to: "USD", amount: "1" });

    expect(result.Converted).toBe("108.42");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.convertCurrency({ license: "k", from: "AUD", to: "CNY", amount: "5" });

    expect(result.Code).toBe("Success");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 403 invalid license without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "invalid license" }, 403)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.convertCurrency({ license: "k", from: "EUR", to: "USD", amount: "1" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.convertCurrency({ license: "k", from: "EUR", to: "USD", amount: "1" })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing license key before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.convertCurrency({ license: "", from: "EUR", to: "USD", amount: "1" })).rejects.toThrow(
      "license is required"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("convert_currency handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createConvertCurrencyTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ license: "k", from: "EUR", to: "USD", amount: "100" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.Converted).toBe("108.42");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("amount")).toBe("100");
  });

  test("convert_currency schema rejects an empty license", () => {
    const parsed = ConvertCurrencyInput.safeParse({ license: "", from: "EUR", to: "USD", amount: "1" });
    expect(parsed.success).toBe(false);
  });

  test("convert_currency schema rejects unknown properties", () => {
    const parsed = ConvertCurrencyInput.safeParse({
      license: "k",
      from: "EUR",
      to: "USD",
      amount: "1",
      unexpected: true,
    });
    expect(parsed.success).toBe(false);
  });
});
